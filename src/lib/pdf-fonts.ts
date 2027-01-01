import fs from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";
import type { PDFDocument, PDFFont, PDFPage, RGB } from "pdf-lib";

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

let cachedFontBuffers: Partial<Record<FontKey, Uint8Array>> = {};

function loadFontBuffer(key: FontKey): Uint8Array {
  const hit = cachedFontBuffers[key];
  if (hit) return hit;
  const buf = new Uint8Array(fs.readFileSync(path.join(FONT_DIR, FONT_FILES[key])));
  cachedFontBuffers[key] = buf;
  return buf;
}

export interface SvcPdfFonts {
  getFont(script: ScriptKind, bold: boolean): Promise<PDFFont>;
}

/**
 * Registers fontkit@2.x and returns a lazy per-script embedder for SIL-OFL
 * Noto Sans fonts covering English/Latin (+ INR symbol), Gujarati, and
 * Devanagari (Hindi). Uses subset: false for fontkit@2.x compatibility and
 * full OpenType shaping table integrity in PDF viewers.
 */
export function createSvcPdfFonts(pdfDoc: PDFDocument): SvcPdfFonts {
  pdfDoc.registerFontkit(fontkit as unknown as Parameters<PDFDocument["registerFontkit"]>[0]);
  const embedded = new Map<FontKey, Promise<PDFFont>>();

  return {
    getFont(script: ScriptKind, bold: boolean): Promise<PDFFont> {
      const key: FontKey =
        script === "gujarati"
          ? bold
            ? "gujaratiBold"
            : "gujaratiRegular"
          : script === "devanagari"
          ? bold
            ? "devanagariBold"
            : "devanagariRegular"
          : bold
          ? "latinBold"
          : "latinRegular";

      let pending = embedded.get(key);
      if (!pending) {
        pending = pdfDoc.embedFont(loadFontBuffer(key), { subset: false });
        embedded.set(key, pending);
      }
      return pending;
    },
  };
}

function classifyCodePoint(cp: number): ScriptKind {
  // Gujarati block + Gujarati digits/signs
  if (cp >= 0x0a80 && cp <= 0x0aff) return "gujarati";
  // Devanagari block + extended + danda
  if ((cp >= 0x0900 && cp <= 0x097f) || (cp >= 0xa8e0 && cp <= 0xa8ff)) return "devanagari";
  return "latin";
}

/**
 * Strips non-printable control characters while preserving valid Unicode text
 * across Latin, Gujarati, and Devanagari scripts.
 */
export function sanitizePdfText(raw: string): string {
  return String(raw ?? "")
    .replace(/\r\n|\r|\n/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

/**
 * Safely truncates Unicode text by code points without splitting combining
 * marks, Indic matras, or viramas mid-sequence.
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
 * "Aaravભાઈ शर्मा (Std 10)" draw each script with its proper embedded font.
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
 * Draws single-line English, Gujarati, Hindi, or mixed-script text cleanly
 * without ever throwing WinAnsi encoding errors.
 */
export async function drawMultilingualText(
  page: PDFPage,
  text: string,
  options: {
    x: number;
    y: number;
    size: number;
    color: RGB;
    fonts: SvcPdfFonts;
    bold?: boolean;
  }
): Promise<void> {
  const { x, y, size, color, fonts, bold = false } = options;
  const runs = splitTextByScript(text);
  let cursorX = x;

  for (const run of runs) {
    const font = await fonts.getFont(run.script, bold);
    try {
      page.drawText(run.text, { x: cursorX, y, size, font, color });
      cursorX += font.widthOfTextAtSize(run.text, size);
    } catch {
      let safe = "";
      for (const ch of run.text) {
        try {
          font.widthOfTextAtSize(ch, size);
          safe += ch;
        } catch {
          safe += "?";
        }
      }
      if (safe) {
        page.drawText(safe, { x: cursorX, y, size, font, color });
        cursorX += font.widthOfTextAtSize(safe, size);
      }
    }
  }
}
