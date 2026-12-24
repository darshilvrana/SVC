import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const m4 = fs.readFileSync(path.join(root, "supabase/migrations/0004_storage_bucket.sql"), "utf8");
const storageSrc = fs.readFileSync(path.join(root, "src/lib/storage/materials.ts"), "utf8");
const routeSrc = fs.readFileSync(path.join(root, "src/app/api/materials/[id]/route.ts"), "utf8");

// 1. Storage bucket is private and idempotent
assert.match(m4, /'svc-study-materials'/);
assert.match(m4, /FALSE,\s*15728640/, "Bucket must be private (FALSE) with 15MB limit");
assert.match(m4, /ON CONFLICT \(id\) DO NOTHING/);
assert.doesNotMatch(m4, /CREATE POLICY.*ON storage\.objects/i, "No public policies allowed on storage.objects");
console.log("PASS: Storage bucket migration is private, 15MB-capped, idempotent, zero public policies");

// 2. Service role key never imported in any client component
function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const clientLeaks = walk(path.join(root, "src/components")).filter((f) => {
  const txt = fs.readFileSync(f, "utf8");
  return txt.includes("SUPABASE_SERVICE_ROLE_KEY") || txt.includes("DATABASE_URL");
});
assert.equal(clientLeaks.length, 0, `Secret leak in client components: ${clientLeaks.join(", ")}`);
console.log("PASS: Zero server secrets referenced in src/components/");

// 3. Storage layer checks magic bytes & uses signed URLs
assert.match(storageSrc, /verifyFileSignature/);
assert.match(storageSrc, /createSignedUrl/);
assert.match(storageSrc, /path\.basename/);
assert.match(routeSrc, /Cache-Control": "no-store"/);
console.log("PASS: Magic-byte verification, path traversal guard, and no-store signed URL redirect present");

console.log("\nALL STORAGE SECURITY CHECKS PASSED!");
