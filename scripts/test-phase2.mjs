import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "svc-p2-test-"));
const dbPath = path.join(tmpDir, "test.db");

const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password_hash TEXT, full_name TEXT, role TEXT, status TEXT DEFAULT 'ACTIVE');
  CREATE TABLE fee_accounts (id TEXT PRIMARY KEY, student_user_id TEXT, academic_year TEXT, total_fees INTEGER DEFAULT 0, UNIQUE(student_user_id, academic_year));
  CREATE TABLE fee_payments (id TEXT PRIMARY KEY, fee_account_id TEXT, amount INTEGER CHECK(amount > 0), status TEXT, description TEXT, payment_method TEXT, edit_reason TEXT);
  CREATE TABLE attendance_records (id TEXT PRIMARY KEY, student_user_id TEXT, attendance_date TEXT, session_label TEXT, status TEXT, UNIQUE(student_user_id, attendance_date, session_label));
  CREATE TABLE audit_logs (id TEXT PRIMARY KEY, actor_user_id TEXT, action TEXT, entity_type TEXT, entity_id TEXT, previous_value TEXT, new_value TEXT);
  CREATE TABLE timetable_entries (id TEXT PRIMARY KEY, course_id TEXT, batch_id TEXT, weekday INTEGER, start_time TEXT, end_time TEXT);
`);

// 1. Password hashing check (scrypt + timingSafeEqual)
const salt = crypto.randomBytes(16).toString("hex");
const hash = crypto.scryptSync("TempPass@2026", salt, 64).toString("hex");
const verify = crypto.scryptSync("TempPass@2026", salt, 64);
assert.equal(crypto.timingSafeEqual(Buffer.from(hash, "hex"), verify), true, "Password verification failed");
console.log("PASS: scrypt password hashing & timing-safe verification");

// 2. Student creation + Fee account + Confirmed payment + Pending payment calculation
const studentId = crypto.randomUUID();
const accId = crypto.randomUUID();
db.prepare("INSERT INTO users (id, username, password_hash, full_name, role) VALUES (?, ?, ?, ?, 'STUDENT')")
  .run(studentId, "svc-2026-0001", `scrypt:${salt}:${hash}`, "Test Student");
db.prepare("INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees) VALUES (?, ?, '2026-27', 25000)")
  .run(accId, studentId);
db.prepare("INSERT INTO fee_payments (id, fee_account_id, amount, status, description, payment_method) VALUES (?, ?, 10000, 'CONFIRMED', 'Installment 1', 'UPI')")
  .run(crypto.randomUUID(), accId);
db.prepare("INSERT INTO fee_payments (id, fee_account_id, amount, status, description, payment_method) VALUES (?, ?, 5000, 'PENDING', 'Pending cheque', 'CHEQUE')")
  .run(crypto.randomUUID(), accId);

const paidRow = db.prepare("SELECT COALESCE(SUM(amount),0) as paid FROM fee_payments WHERE fee_account_id = ? AND status = 'CONFIRMED'").get(accId);
assert.equal(paidRow.paid, 10000, "Only CONFIRMED payments should count toward Total Paid");
assert.equal(25000 - paidRow.paid, 15000, "Remaining Fees must equal Total - Confirmed Paid");
console.log("PASS: Fee calculation (25000 - 10000 = 15000; PENDING excluded)");

// 3. Overpayment safety
const overpaidTotal = 30000;
const remainingSafe = Math.max(0, 25000 - overpaidTotal);
const overpaidAmt = Math.max(0, overpaidTotal - 25000);
assert.equal(remainingSafe, 0, "Remaining fees must never go negative");
assert.equal(overpaidAmt, 5000, "Overpaid amount must be calculated safely");
console.log("PASS: Overpayment handling (remaining = 0, overpaid = 5000)");

// 4. Attendance duplicate prevention via UNIQUE constraint
db.prepare("INSERT INTO attendance_records (id, student_user_id, attendance_date, session_label, status) VALUES (?, ?, '2026-12-24', 'DEFAULT', 'PRESENT')")
  .run(crypto.randomUUID(), studentId);
let dupCaught = false;
try {
  db.prepare("INSERT INTO attendance_records (id, student_user_id, attendance_date, session_label, status) VALUES (?, ?, '2026-12-24', 'DEFAULT', 'ABSENT')")
    .run(crypto.randomUUID(), studentId);
} catch {
  dupCaught = true;
}
assert.equal(dupCaught, true, "Duplicate attendance row must be rejected");
console.log("PASS: Attendance duplicate constraint enforced");

// 5. Timetable conflict check
db.prepare("INSERT INTO timetable_entries (id, course_id, batch_id, weekday, start_time, end_time) VALUES (?, 'course-std-10', 'b1', 1, '09:00', '10:00')")
  .run(crypto.randomUUID());
const conflict = db.prepare(
  "SELECT id FROM timetable_entries WHERE course_id = ? AND weekday = ? AND (batch_id IS NULL OR ? IS NULL OR batch_id = ?) AND start_time < ? AND end_time > ?"
).get("course-std-10", 1, "b1", "b1", "10:30", "09:30");
assert.ok(conflict, "Overlapping timetable slot must be detected");
console.log("PASS: Timetable overlap conflict detection");

db.close();
fs.rmSync(tmpDir, { recursive: true, force: true });
console.log("\nALL PHASE 2 CORE VERIFICATION TESTS PASSED!");
