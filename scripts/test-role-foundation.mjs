import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const migration = read("supabase/migrations/0005_phase5a_roles_foundation.sql");

check("migration 0005 is non-destructive", () => {
  assert.ok(!/\bDROP\s+TABLE\b/i.test(migration), "Must not DROP TABLE");
  assert.ok(!/\bTRUNCATE\b/i.test(migration), "Must not TRUNCATE");
  assert.ok(!/\bDELETE\s+FROM\b/i.test(migration), "Must not DELETE FROM");
});

check("migration 0005 widens users_role_check to all 5 roles", () => {
  for (const role of ["OWNER", "ADMIN", "TEACHER", "STUDENT", "PARENT"]) {
    assert.ok(migration.includes(`'${role}'`), `Missing role ${role} in migration`);
  }
  assert.match(migration, /users_role_check/i);
});

check("migration 0005 creates all 4 relationship tables with RLS enabled", () => {
  for (const tbl of [
    "teacher_profiles",
    "teacher_assignments",
    "parent_profiles",
    "parent_student_links",
  ]) {
    assert.match(migration, new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${tbl}\\b`, "i"), `Missing table ${tbl}`);
    assert.match(migration, new RegExp(`ALTER\\s+TABLE\\s+${tbl}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i"), `RLS not enabled on ${tbl}`);
  }
});

check("migration 0005 has no permissive anon/public policies", () => {
  assert.ok(!/USING\s*\(\s*true\s*\)/i.test(migration), "No USING (true) allowed");
  assert.ok(!/TO\s+anon\b/i.test(migration), "No anon policy allowed");
  assert.ok(!/TO\s+public\b/i.test(migration), "No public policy allowed");
});

const middleware = read("src/middleware.ts");
check("middleware matcher protects all 4 private portals", () => {
  for (const p of ["/admin/:path*", "/teacher/:path*", "/student/:path*", "/parent/:path*"]) {
    assert.ok(middleware.includes(`"${p}"`), `Middleware missing matcher ${p}`);
  }
  assert.ok(middleware.includes("/login"), "Middleware must redirect to /login");
});

const permsSrc = read("src/lib/auth/permissions.ts");
check("permissions module enforces deny-by-default and blocks role escalation", () => {
  assert.ok(permsSrc.includes('if (!role) return false;'), "hasPermission must deny null/undefined role");
  assert.ok(permsSrc.includes('if (actorRole === "OWNER") return true;'), "OWNER can assign roles");
  assert.ok(
    permsSrc.includes('return targetRole === "TEACHER" || targetRole === "STUDENT" || targetRole === "PARENT";'),
    "ADMIN must not assign OWNER or ADMIN"
  );
  assert.ok(permsSrc.includes("return false;"), "Default canAssignRole must return false");
  for (const pair of [
    'OWNER: "/admin"',
    'ADMIN: "/admin"',
    'TEACHER: "/teacher"',
    'STUDENT: "/student"',
    'PARENT: "/parent"',
  ]) {
    assert.ok(permsSrc.includes(pair), `Missing ROLE_HOME_PATH entry: ${pair}`);
  }
});

check("teacher and parent layouts/pages call requireRole explicitly", () => {
  for (const rel of [
    "src/app/teacher/layout.tsx",
    "src/app/teacher/page.tsx",
    "src/app/parent/layout.tsx",
    "src/app/parent/page.tsx",
  ]) {
    const content = read(rel);
    assert.match(content, /requireRole\(/, `${rel} must call requireRole(...)`);
  }
});

check("trilingual portal keys exist in EN, GU, and HI dictionaries", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const content = read(rel);
    assert.ok(content.includes("portals:"), `${rel} missing portals section`);
    assert.ok(content.includes("teacher:"), `${rel} missing portals.teacher`);
    assert.ok(content.includes("parent:"), `${rel} missing portals.parent`);
    assert.ok(content.includes("dashboardLink:"), `${rel} missing dashboardLink`);
  }
});

check("PortalShell and PublicShell/Home support all 4 portals", () => {
  const portalShell = read("src/components/layout/PortalShell.tsx");
  assert.ok(portalShell.includes('"student" | "admin" | "teacher" | "parent"'));
  for (const rel of [
    "src/components/public/PublicShell.tsx",
    "src/components/public/PublicHomeView.tsx",
  ]) {
    const content = read(rel);
    assert.ok(content.includes("getPortalHome(sessionRole)"), `${rel} must use getPortalHome(sessionRole)`);
    assert.ok(content.includes("t.portals.teacher.dashboardLink"), `${rel} missing teacher label`);
    assert.ok(content.includes("t.portals.parent.dashboardLink"), `${rel} missing parent label`);
  }
});

console.log(`\nALL ${passed} ROLE FOUNDATION CHECKS PASSED`);
