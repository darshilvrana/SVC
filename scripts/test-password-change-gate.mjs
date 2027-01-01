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

console.log("=== SVC Optional Temporary-Password Workflow Suite ===");

const guards = read("src/lib/auth/guards.ts");
const session = read("src/lib/auth/session.ts");
const loginRoute = read("src/app/api/auth/login/route.ts");
const changePwdRoute = read("src/app/api/auth/change-password/route.ts");
const studentLayout = read("src/app/student/layout.tsx");
const studentSettings = read("src/components/student/StudentSettingsView.tsx");
const passwordForm = read("src/components/auth/PasswordChangeForm.tsx");
const changePwdPage = read("src/app/change-password/page.tsx");
const notificationsPage = read("src/app/notifications/page.tsx");
const receiptPage = read("src/app/receipts/[paymentId]/page.tsx");
const reportCardPage = read("src/app/report-cards/[examId]/page.tsx");
const tempCredsRoute = read("src/app/api/admin/students/temp-credentials/route.ts");
const adminStudents = read("src/components/admin/AdminStudentsView.tsx");

check("Unauthenticated users remain blocked (401 in guards, /login redirect in session)", () => {
  assert.match(guards, /if \(!user\)[\s\S]*status:\s*401/);
  assert.match(session, /if \(!user\)\s*\{\s*redirect\("\/login"\);/);
  assert.match(guards, /isAdminRole\(res\.user\.role\)/);
  assert.match(guards, /hasPermission\(res\.user\.role,\s*permission\)/);
});

check("Temporary-password students are NOT blocked from dashboard, APIs, or standalone pages", () => {
  assert.doesNotMatch(guards, /passwordChangeRequired/);
  assert.doesNotMatch(guards, /mustChangePassword/);
  assert.doesNotMatch(session, /redirect\("\/change-password"\)/);
  assert.doesNotMatch(loginRoute, /\?\s*"\/change-password"/);
  assert.doesNotMatch(studentLayout, /mustChangePassword/);
  assert.doesNotMatch(notificationsPage, /mustChangePassword/);
  assert.doesNotMatch(receiptPage, /mustChangePassword/);
  assert.doesNotMatch(reportCardPage, /mustChangePassword/);
});

check("must_change_password flag is preserved in login & session tracking", () => {
  assert.match(session, /must_change_password/);
  assert.match(session, /mustChangePassword:\s*Boolean\(row\.must_change_password\)/);
  assert.match(loginRoute, /mustChangePassword:\s*Boolean\(user\.must_change_password\)/);
});

check("Student Settings exposes PasswordChangeForm with validation & show/hide toggles", () => {
  assert.match(studentSettings, /<PasswordChangeForm\s*\/>/);
  assert.match(passwordForm, /\/api\/auth\/change-password/);
  assert.match(passwordForm, /newPassword\.length\s*<\s*8/);
  assert.match(passwordForm, /newPassword\s*!==\s*confirmPassword/);
  assert.match(passwordForm, /showCurrent/);
  assert.match(passwordForm, /showNew/);
  assert.match(passwordForm, /showConfirm/);
});

check("change-password API clears must_change_password, revokes other sessions & invalidates cache", () => {
  assert.match(changePwdRoute, /must_change_password\s*=\s*FALSE/);
  assert.match(changePwdRoute, /newPasswordSameAsOld/);
  assert.match(changePwdRoute, /DELETE FROM sessions/);
  assert.match(changePwdRoute, /invalidateSessionCacheByUserId\(user\.id\)/);
});

check("Standalone /change-password page remains accessible to authenticated users", () => {
  assert.match(changePwdPage, /if \(!user\)\s*\{\s*redirect\("\/login\?next=%2Fchange-password"\);/);
  assert.doesNotMatch(changePwdPage, /if \(!user\.mustChangePassword\)/);
});

check("Admin Temp Credentials stays strictly ADMIN/OWNER-only with updated optional wording", () => {
  assert.match(tempCredsRoute, /requireApiAdmin\(\)/);
  assert.match(tempCredsRoute, /must_change_password.*=\s*TRUE/);
  assert.match(tempCredsRoute, /verifyPassword\(candidate,\s*r\.password_hash\)/);
  assert.match(tempCredsRoute, /no-store,\s*private/);
  assert.match(tempCredsRoute, /Student Settings → Change Password/);
  assert.doesNotMatch(tempCredsRoute, /required to set a new password/i);
  assert.match(adminStudents, /Student Settings → Change Password/);
  assert.doesNotMatch(adminStudents, /forced to set a new password/i);
});

console.log(`\nALL ${passed}/${passed} OPTIONAL TEMPORARY-PASSWORD CHECKS PASSED!`);
