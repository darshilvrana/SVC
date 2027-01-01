import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

console.log("=== SVC Mandatory Password-Change Security Hardening Suite ===");

const guards = read("src/lib/auth/guards.ts");
const session = read("src/lib/auth/session.ts");
const loginRoute = read("src/app/api/auth/login/route.ts");
const changePwdRoute = read("src/app/api/auth/change-password/route.ts");
const logoutRoute = read("src/app/api/auth/logout/route.ts");
const studentLayout = read("src/app/student/layout.tsx");
const changePwdPage = read("src/app/change-password/page.tsx");
const notificationsPage = read("src/app/notifications/page.tsx");
const receiptPage = read("src/app/receipts/[paymentId]/page.tsx");
const reportCardPage = read("src/app/report-cards/[examId]/page.tsx");
const tempCredsRoute = read("src/app/api/admin/students/temp-credentials/route.ts");
const middleware = read("src/middleware.ts");

check("requireApiUser enforces 401 for unauth and 403 passwordChangeRequired for flagged users", () => {
  assert.match(guards, /if \(!user\)[\s\S]*status:\s*401/);
  assert.match(
    guards,
    /if \(user\.mustChangePassword\)[\s\S]*error:\s*"passwordChangeRequired"[\s\S]*status:\s*403/
  );
  // Confirm shared guards delegate through requireApiUser
  assert.match(guards, /export async function requireApiRole[\s\S]*requireApiUser\(\)/);
  assert.match(guards, /export async function requireApiPermission[\s\S]*requireApiUser\(\)/);
  assert.match(guards, /export async function requireApiAdmin[\s\S]*requireApiUser\(\)/);
  assert.match(guards, /export async function requireApiStudent[\s\S]*requireApiRole\(\["STUDENT"\]\)/);
  assert.match(guards, /export async function requireApiTeacher[\s\S]*requireApiRole\(\["TEACHER"\]\)/);
});

check("Password-change and logout endpoints stay accessible while flagged", () => {
  assert.match(changePwdRoute, /getCurrentUser\(\)/);
  assert.doesNotMatch(changePwdRoute, /requireApiUser\(\)/);
  assert.match(logoutRoute, /getCurrentUser\(\)/);
  assert.doesNotMatch(logoutRoute, /requireApiUser\(\)/);
});

check("change-password clears must_change_password, blocks same password, and revokes other sessions", () => {
  assert.match(changePwdRoute, /must_change_password\s*=\s*FALSE/);
  assert.match(changePwdRoute, /newPasswordSameAsOld/);
  assert.match(changePwdRoute, /DELETE FROM sessions/);
  assert.match(changePwdRoute, /invalidateSessionCacheByUserId\(user\.id\)/);
});

check("login redirects flagged accounts directly to /change-password", () => {
  assert.match(loginRoute, /must_change_password/);
  assert.match(loginRoute, /user\.must_change_password\s*\?\s*"\/change-password"/);
});

check("requireRole and all standalone authenticated pages redirect flagged users to /change-password", () => {
  assert.match(session, /export async function requireRole[\s\S]*if \(user\.mustChangePassword\)\s*\{\s*redirect\("\/change-password"\);/);
  assert.match(studentLayout, /mustChangePassword/);
  assert.match(notificationsPage, /if \(user\.mustChangePassword\)\s*redirect\("\/change-password"\);/);
  assert.match(receiptPage, /if \(user\.mustChangePassword\)\s*redirect\("\/change-password"\);/);
  assert.match(reportCardPage, /if \(user\.mustChangePassword\)\s*redirect\("\/change-password"\);/);
});

check("/change-password page is protected by middleware and redirects unflagged users home", () => {
  assert.match(middleware, /"\/change-password"/);
  assert.match(changePwdPage, /if \(!user\.mustChangePassword\)/);
  assert.match(changePwdPage, /getPortalHome\(user\.role\)/);
});

check("Temp credentials endpoint remains strictly ADMIN/OWNER-only with no-store headers", () => {
  assert.match(tempCredsRoute, /requireApiAdmin\(\)/);
  assert.match(tempCredsRoute, /must_change_password.*=\s*TRUE/);
  assert.match(tempCredsRoute, /verifyPassword\(candidate,\s*r\.password_hash\)/);
  assert.match(tempCredsRoute, /no-store,\s*private/);
});

console.log(`\nALL ${passed}/${passed} PASSWORD-CHANGE GATE SECURITY CHECKS PASSED!`);
