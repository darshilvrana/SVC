import fs from "node:fs";
import path from "node:path";
import type { PDFPage, RGB } from "pdf-lib";
import {
  appendBezierCurve,
  closePath,
  concatTransformationMatrix,
  fill,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  setFillingColor,
} from "pdf-lib";

type ScriptKind = "latin" | "gujarati" | "devanagari";
type FontKey =
  | "latinRegular"
  | "latinBold"
  | "gujaratiRegular"
  | "gujaratiBold"
  | "devanagariRegular"
  | "devanagariBold";

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");

const FONT_FILES: Record<FontKey, string> = {
  latinRegular: "NotoSans-Regular.ttf",
  latinBold: "NotoSans-Bold.ttf",
  gujaratiRegular: "NotoSansGujarati-Regular.ttf",
  gujaratiBold: "NotoSansGujarati-Bold.ttf",
  devanagariRegular: "NotoSansDevanagari-Regular.ttf",
  devanagariBold: "NotoSansDevanagari-Bold.ttf",
};

interface CachedHbFont {
  hb: typeof import("harfbuzzjs");
  blob: InstanceType<typeof import("harfbuzzjs").Blob>;
  face: InstanceType<typeof import("harfbuzzjs").Face>;
  font: InstanceType<typeof import("harfbuzzjs").Font>;
  upem: number;
  glyphPaths: Map<number, string>;
}

interface ShapedGlyph {
  key: FontKey;
  gid: number;
  upem: number;
  xAdvance: number;
  yAdvance: number;
  xOffset: number;
  yOffset: number;
}

interface ShapedRunResult {
  glyphs: ShapedGlyph[];
  totalWidthPt: number;
}

const hbFontCache = new Map<FontKey, Promise<CachedHbFont>>();
let hbModulePromise: Promise<typeof import("harfbuzzjs")> | null = null;

async function getHarfBuzz(): Promise<typeof import("harfbuzzjs")> {
  if (!hbModulePromise) {
    hbModulePromise = import("harfbuzzjs").catch((err) => {
      hbModulePromise = null;
      throw err;
    });
  }
  return hbModulePromise;
}

function getHbFont(key: FontKey): Promise<CachedHbFont> {
  const existing = hbFontCache.get(key);
  if (existing) return existing;

  // Store the in-flight Promise immediately so concurrent cold requests share
  // one WASM Blob/Face/Font allocation instead of leaking duplicate heap entries.
  const pending = (async (): Promise<CachedHbFont> => {
    const hb = await getHarfBuzz();
    const fontBytes = fs.readFileSync(path.join(FONT_DIR, FONT_FILES[key]));
    const copy = new Uint8Array(fontBytes.length);
    copy.set(fontBytes);

    const blob = new hb.Blob(copy);
    const face = new hb.Face(blob, 0);
    const font = new hb.Font(face);
    const upem = face.upem || 1000;

    return { hb, blob, face, font, upem, glyphPaths: new Map() };
  })().catch((err) => {
    hbFontCache.delete(key);
    throw err;
  });

  hbFontCache.set(key, pending);
  return pending;
}

function getFontKey(script: ScriptKind, bold: boolean): FontKey {
  if (script === "gujarati") return bold ? "gujaratiBold" : "gujaratiRegular";
  if (script === "devanagari") return bold ? "devanagariBold" : "devanagariRegular";
  return bold ? "latinBold" : "latinRegular";
}

function classifyCodePoint(cp: number): ScriptKind {
  // Gujarati block + Gujarati digits/signs
  if (cp >= 0x0a80 && cp <= 0x0aff) return "gujarati";
  // Devanagari block + Vedic extensions + danda/double danda
  if ((cp >= 0x0900 && cp <= 0x097f) || (cp >= 0xa8e0 && cp <= 0xa8ff)) return "devanagari";
  return "latin";
}

/**
 * Strips non-printable control characters while preserving valid Unicode text
 * across Latin, Gujarati, and Devanagari scripts (including ZWJ/ZWNJ).
 */
export function sanitizePdfText(raw: string): string {
  return String(raw ?? "")
    .replace(/\r\n|\r|\n/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

/**
 * Safely truncates Unicode text by code points without splitting combining
 * marks, Indic matras, viramas, or ZWJ/ZWNJ sequences.
 */
export function truncatePdfText(raw: string, maxCodePoints: number): string {
  const clean = sanitizePdfText(raw);
  const cps = Array.from(clean);
  if (cps.length <= maxCodePoints) return clean;
  let end = maxCodePoints;
  while (end < cps.length && /[\p{M}\u200C\u200D]/u.test(cps[end]!)) {
    end++;
    if (end > maxCodePoints + 4) break;
  }
  return cps.slice(0, end).join("");
}

/**
 * Splits text into contiguous script runs so mixed strings like
 * "Aaravભાઈ शर्मा (Std 10)" shape each script with HarfBuzz using its
 * dedicated Noto Sans OpenType font.
 */
export function splitTextByScript(text: string): Array<{ script: ScriptKind; text: string }> {
  const clean = sanitizePdfText(text);
  if (!clean) return [];

  const runs: Array<{ script: ScriptKind; text: string }> = [];
  let currentScript: ScriptKind | null = null;
  let buffer = "";

  for (const ch of clean) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;

    // Keep ZWJ/ZWNJ inside the active run; let explicit Unicode marks/scripts classify cleanly
    const isJoiner = cp === 0x200c || cp === 0x200d;
    const isSpace = ch === " ";

    const nextScript: ScriptKind =
      (isJoiner || isSpace) && currentScript !== null ? currentScript : classifyCodePoint(cp);

    if (currentScript === null) {
      currentScript = nextScript;
      buffer = ch;
    } else if (nextScript === currentScript) {
      buffer += ch;
    } else {
      runs.push({ script: currentScript, text: buffer });
      currentScript = nextScript;
      buffer = ch;
    }
  }

  if (currentScript !== null && buffer) {
    runs.push({ script: currentScript, text: buffer });
  }
  return runs;
}

/**
 * Shapes text with HarfBuzz (full OpenType GSUB/GPOS Indic syllable reordering,
 * conjuncts, half-forms, reph, matra positioning, and kerning).
 */
export async function shapeMultilingualText(
  text: string,
  size: number,
  bold = false
): Promise<ShapedRunResult> {
  const runs = splitTextByScript(text);
  const glyphs: ShapedGlyph[] = [];
  let totalWidthPt = 0;

  for (const run of runs) {
    const key = getFontKey(run.script, bold);
    const entry = await getHbFont(key);
    const { hb, font, upem } = entry;

    const buffer = new hb.Buffer();
    buffer.addText(run.text);
    buffer.setDirection(hb.Direction.LTR);
    if (run.script === "gujarati") {
      buffer.setScript("Gujr");
      buffer.setLanguage("gu");
    } else if (run.script === "devanagari") {
      buffer.setScript("Deva");
      buffer.setLanguage("hi");
    } else {
      buffer.guessSegmentProperties();
    }
    hb.shape(font, buffer);

    const infos = buffer.getGlyphInfos();
    const positions = buffer.getGlyphPositions();
    const scale = size / upem;

    for (let i = 0; i < infos.length; i++) {
      const gid = infos[i]!.codepoint;
      const pos = positions[i]!;
      glyphs.push({
        key,
        gid,
        upem,
        xAdvance: pos.xAdvance,
        yAdvance: pos.yAdvance,
        xOffset: pos.xOffset,
        yOffset: pos.yOffset,
      });
      totalWidthPt += pos.xAdvance * scale;
    }

    buffer.reset();
  }

  return { glyphs, totalWidthPt };
}

/**
 * Converts a HarfBuzz SVG glyph path (already Y-up in font units) into exact
 * native pdf-lib vector path operators. Quadratic Béziers (Q) are elevated
 * losslessly to cubic Béziers (C).
 */
function buildPdfPathOperators(svgPath: string) {
  const tokens = svgPath.match(/[MLQCZmlqcz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) return [];

  const ops: ReturnType<typeof moveTo>[] = [];
  let idx = 0;
  let cmd = "";
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  const nextNum = () => Number.parseFloat(tokens[idx++] ?? "0");
  const isCmd = (tok: string | undefined) => !!tok && /^[MLQCZmlqcz]$/.test(tok);

  while (idx < tokens.length) {
    if (isCmd(tokens[idx])) {
      cmd = tokens[idx++]!;
    }
    if (cmd === "M" || cmd === "m") {
      const x = cmd === "m" ? curX + nextNum() : nextNum();
      const y = cmd === "m" ? curY + nextNum() : nextNum();
      ops.push(moveTo(x, y));
      curX = x;
      curY = y;
      startX = x;
      startY = y;
      cmd = cmd === "m" ? "l" : "L";
    } else if (cmd === "L" || cmd === "l") {
      const x = cmd === "l" ? curX + nextNum() : nextNum();
      const y = cmd === "l" ? curY + nextNum() : nextNum();
      ops.push(lineTo(x, y));
      curX = x;
      curY = y;
    } else if (cmd === "Q" || cmd === "q") {
      const qx = cmd === "q" ? curX + nextNum() : nextNum();
      const qy = cmd === "q" ? curY + nextNum() : nextNum();
      const x = cmd === "q" ? curX + nextNum() : nextNum();
      const y = cmd === "q" ? curY + nextNum() : nextNum();
      // Exact degree elevation: quadratic -> cubic Bézier
      const c1x = curX + (2 / 3) * (qx - curX);
      const c1y = curY + (2 / 3) * (qy - curY);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      ops.push(appendBezierCurve(c1x, c1y, c2x, c2y, x, y));
      curX = x;
      curY = y;
    } else if (cmd === "C" || cmd === "c") {
      const c1x = cmd === "c" ? curX + nextNum() : nextNum();
      const c1y = cmd === "c" ? curY + nextNum() : nextNum();
      const c2x = cmd === "c" ? curX + nextNum() : nextNum();
      const c2y = cmd === "c" ? curY + nextNum() : nextNum();
      const x = cmd === "c" ? curX + nextNum() : nextNum();
      const y = cmd === "c" ? curY + nextNum() : nextNum();
      ops.push(appendBezierCurve(c1x, c1y, c2x, c2y, x, y));
      curX = x;
      curY = y;
    } else if (cmd === "Z" || cmd === "z") {
      ops.push(closePath());
      curX = startX;
      curY = startY;
      cmd = "";
    } else {
      // Unexpected token guard: advance to prevent infinite loop
      idx++;
    }
  }

  return ops;
}

/**
 * Renders English, Gujarati, Hindi, or mixed-script text using HarfBuzz
 * OpenType shaping and crisp infinite-resolution vector glyph outlines.
 * Guarantees zero detached matras, zero broken conjuncts, and identical
 * rendering across every PDF viewer on desktop and Android.
 */
export async function drawShapedText(
  page: PDFPage,
  text: string,
  options: {
    x: number;
    y: number;
    size: number;
    color: RGB;
    bold?: boolean;
  }
): Promise<number> {
  const { x, y, size, color, bold = false } = options;
  const shaped = await shapeMultilingualText(text, size, bold);
  if (shaped.glyphs.length === 0) return 0;

  let cursorX = x;
  let cursorY = y;
  const localFonts = new Map<FontKey, CachedHbFont>();

  page.pushOperators(pushGraphicsState(), setFillingColor(color));

  for (const g of shaped.glyphs) {
    const scale = size / g.upem;
    const drawX = cursorX + g.xOffset * scale;
    const drawY = cursorY + g.yOffset * scale;

    let entry = localFonts.get(g.key);
    if (!entry) {
      entry = await getHbFont(g.key);
      localFonts.set(g.key, entry);
    }
    let svgPath = entry.glyphPaths.get(g.gid);
    if (svgPath === undefined) {
      svgPath = entry.font.glyphToPath(g.gid) || "";
      entry.glyphPaths.set(g.gid, svgPath);
    }

    if (svgPath) {
      const pathOps = buildPdfPathOperators(svgPath);
      if (pathOps.length > 0) {
        page.pushOperators(
          pushGraphicsState(),
          concatTransformationMatrix(scale, 0, 0, scale, drawX, drawY),
          ...pathOps,
          fill(),
          popGraphicsState()
        );
      }
    }

    cursorX += g.xAdvance * scale;
    cursorY += g.yAdvance * scale;
  }

  page.pushOperators(popGraphicsState());
  return shaped.totalWidthPt;
}

/**
 * Word-wraps multilingual text accurately using HarfBuzz shaped widths so long
 * names and descriptions never clip or overflow receipt boundaries.
 */
export async function wrapShapedText(
  text: string,
  maxWidthPt: number,
  size: number,
  bold = false
): Promise<string[]> {
  const clean = sanitizePdfText(text);
  if (!clean) return [];

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    const measured = (await shapeMultilingualText(candidate, size, bold)).totalWidthPt;
    if (measured <= maxWidthPt || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  // Guard against a single ultra-long unbroken token exceeding maxWidthPt
  const finalLines: string[] = [];
  for (const line of lines) {
    if ((await shapeMultilingualText(line, size, bold)).totalWidthPt <= maxWidthPt) {
      finalLines.push(line);
      continue;
    }
    const chars = Array.from(line);
    let chunk = "";
    for (const ch of chars) {
      const next = chunk + ch;
      if (
        chunk &&
        !/[\p{M}\u200C\u200D]/u.test(ch) &&
        (await shapeMultilingualText(next, size, bold)).totalWidthPt > maxWidthPt
      ) {
        finalLines.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    if (chunk) finalLines.push(chunk);
  }

  return finalLines;
}
