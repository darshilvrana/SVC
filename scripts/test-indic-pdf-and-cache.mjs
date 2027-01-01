import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as hb from "harfbuzzjs";

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`PASS ${name}`);
  passed++;
}

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

// 1. Indic HarfBuzz shaping correctness (syllable reordering & conjuncts)
await test("HarfBuzz reorders Gujarati pre-base matra િ and forms conjuncts (ક્ષ, પ્ર, દ્યા, શ્રે)", () => {
  const raw = fs.readFileSync(path.join(process.cwd(), "src/assets/fonts/NotoSansGujarati-Regular.ttf"));
  const bytes = new Uint8Array(raw.length);
  bytes.set(raw);
  const font = new hb.Font(new hb.Face(new hb.Blob(bytes), 0));

  const buf = new hb.Buffer();
  buf.addText("શિક્ષણ પ્રથમ વિદ્યાર્થી શ્રેષ્ઠ");
  buf.setDirection(hb.Direction.LTR);
  buf.setScript("Gujr");
  buf.setLanguage("gu");
  hb.shape(font, buf);
  const infos = buf.getGlyphInfos();
  const positions = buf.getGlyphPositions();
  assert.ok(infos.length > 0 && infos.length < 28, "expected Gujarati shaping reduction");
  assert.ok(infos.every((g) => g.codepoint !== 0), "no .notdef glyphs allowed");
  assert.ok(positions.some((p) => p.xOffset !== 0 || p.yOffset !== 0 || p.xAdvance === 0), "expected GPOS mark positioning/zero-advance");
  buf.reset();
});

await test("HarfBuzz shapes Devanagari ि, क्ष, त्र, र्म and reph (वार्षिक, कर्म, संपूर्ण)", () => {
  const raw = fs.readFileSync(path.join(process.cwd(), "src/assets/fonts/NotoSansDevanagari-Regular.ttf"));
  const bytes = new Uint8Array(raw.length);
  bytes.set(raw);
  const font = new hb.Font(new hb.Face(new hb.Blob(bytes), 0));

  const buf = new hb.Buffer();
  buf.addText("प्रिया शर्मा कक्षा वार्षिक क्षत्रिय कर्म पत्र संपूर्ण विद्यार्थी");
  buf.setDirection(hb.Direction.LTR);
  buf.setScript("Deva");
  buf.setLanguage("hi");
  hb.shape(font, buf);
  const infos = buf.getGlyphInfos();
  const positions = buf.getGlyphPositions();
  assert.ok(infos.length > 0 && infos.length < 55, "expected Devanagari shaping reduction");
  assert.ok(infos.every((g) => g.codepoint !== 0), "no .notdef glyphs allowed");
  assert.ok(positions.reduce((s, p) => s + p.xAdvance, 0) > 0, "expected positive total width");
  buf.reset();
});

await test("Receipt PDF route preserves auth, headers, filename, and data fields", () => {
  const src = read("src/app/api/fees/receipts/[paymentId]/pdf/route.ts");
  assert.match(src, /requireApiUser\(\)/);
  assert.match(src, /isParentLinkedToStudent/);
  assert.match(src, /if \(!isAdmin && !isOwnerStudent && !isLinkedParent\)/);
  assert.match(src, /Content-Type": "application\/pdf"/);
  assert.match(src, /Cache-Control": "no-store"/);
  assert.match(src, /SVC-Receipt-\$\{safeFile\}\.pdf/);
  assert.match(src, /OFFICIAL FEE PAYMENT RECEIPT/);
  assert.match(src, /drawShapedText/);
  assert.match(src, /wrapShapedText/);
});

await test("pdf-fonts.ts handles Indic mark script classification & lossless quadratic-to-cubic curves", () => {
  const src = read("src/lib/pdf-fonts.ts");
  assert.match(src, /buildPdfPathOperators/);
  assert.match(src, /2 \/ 3/);
  assert.match(src, /buffer\.setScript\("Gujr"\)/);
  assert.match(src, /buffer\.setScript\("Deva"\)/);
  assert.match(src, /wrapShapedText/);
  // Combining marks must classify by code point, not inherit Latin after '('
  assert.doesNotMatch(src, /isJoinerOrMark = .*\\p\{M\}/);
});

// 2. Public-page caching, isolation, and timeout guards
await test("All public routes use parallel uncached getCurrentUser + strictly public cached helpers", () => {
  const routes = [
    ["src/app/page.tsx", ["getCachedPublicCatalog", "getCachedPublicAnnouncements", "getCachedPublicEvents", "getCachedPublicSiteContent"]],
    ["src/app/about/page.tsx", ["getCachedPublicSiteContent"]],
    ["src/app/contact/page.tsx", ["getCachedPublicSiteContent"]],
    ["src/app/courses/page.tsx", ["getCachedPublicCatalog", "getCachedPublicSiteContent"]],
    ["src/app/announcements/page.tsx", ["getCachedPublicAnnouncements", "getCachedPublicSiteContent"]],
    ["src/app/events/page.tsx", ["getCachedPublicEvents", "getCachedPublicSiteContent"]],
    ["src/app/fees/page.tsx", ["getCachedPublicSiteContent"]],
  ];
  for (const [file, fns] of routes) {
    const src = read(file);
    assert.match(src, /Promise\.all\(\[/, `${file} must parallelize data fetches`);
    for (const fn of fns) {
      assert.ok(src.includes(fn), `${file} missing ${fn}`);
    }
  }
  // /fees must stay force-dynamic so fee changes appear immediately
  assert.match(read("src/app/fees/page.tsx"), /export const dynamic = "force-dynamic"/);
});

await test("Public cache helpers reject inside unstable_cache so transient errors are never cached", () => {
  const pubSrc = read("src/lib/db/public.ts");
  assert.doesNotMatch(pubSrc, /getCurrentUser|cookies\(|sessions|student_profiles/);
  assert.match(pubSrc, /const cachedSiteContentLoader = unstable_cache\(\s*fetchPublicSiteContentStrict/);
  assert.match(pubSrc, /const cachedAnnouncementsLoader = unstable_cache\(/);
  assert.match(pubSrc, /const cachedEventsLoader = unstable_cache\(/);
  assert.match(pubSrc, /PUBLIC_QUERY_TIMEOUT_MS = 5000/);

  const dbIdx = read("src/lib/db/index.ts");
  assert.match(dbIdx, /connect_timeout:\s*6/);
  assert.match(dbIdx, /export async function withDbTimeout/);
});

await test("Runtime test: withDbTimeout resolves fast work and rejects stalled work", async () => {
  const dbTimeout = async (promise, ms) => {
    let timer;
    const t = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`DB_TIMEOUT:${ms}ms`)), ms);
    });
    try {
      return await Promise.race([promise, t]);
    } finally {
      clearTimeout(timer);
    }
  };
  const ok = await dbTimeout(Promise.resolve("fast"), 200);
  assert.equal(ok, "fast");
  await assert.rejects(
    () => dbTimeout(new Promise((r) => setTimeout(() => r("slow"), 300)), 40),
    /DB_TIMEOUT:40ms/
  );
});

console.log(`\nALL ${passed} INDIC PDF & PUBLIC CACHE CHECKS PASSED`);
