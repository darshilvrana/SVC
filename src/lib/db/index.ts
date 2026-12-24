import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const DEFAULT_DB_PATH = path.join(process.cwd(), "data", "svc.db");

const globalForDb = globalThis as typeof globalThis & {
  __svcDb?: DatabaseSync;
};

export function getDbPath(): string {
  const configured = process.env.SVC_DB_PATH?.trim();
  if (!configured) return DEFAULT_DB_PATH;
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

function getTableColumns(db: DatabaseSync, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return new Set(rows.map((r) => r.name));
}

function addColumnIfMissing(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
): void {
  const cols = getTableColumns(db, table);
  if (!cols.has(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'STUDENT')),
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')),
      preferred_locale TEXT NOT NULL DEFAULT 'en' CHECK(preferred_locale IN ('en', 'gu', 'hi')),
      phone TEXT,
      email TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      user_agent TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS education_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_gu TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_gu TEXT NOT NULL,
      description_hi TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'layers',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_gu TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL DEFAULT '',
      description_gu TEXT NOT NULL DEFAULT '',
      description_hi TEXT NOT NULL DEFAULT '',
      level_label TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES education_categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_gu TEXT NOT NULL DEFAULT '',
      name_hi TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(course_id, code),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS batches (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      name TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id TEXT PRIMARY KEY,
      student_code TEXT NOT NULL UNIQUE,
      category_id TEXT,
      course_id TEXT,
      batch_id TEXT,
      academic_year TEXT NOT NULL DEFAULT '2026-27',
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      address TEXT,
      guardian_name TEXT,
      guardian_phone TEXT,
      avatar_url TEXT,
      notes TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES education_categories(id) ON DELETE SET NULL,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS fee_accounts (
      id TEXT PRIMARY KEY,
      student_user_id TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      total_fees INTEGER NOT NULL DEFAULT 0 CHECK(total_fees >= 0),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(student_user_id, academic_year),
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fee_payments (
      id TEXT PRIMARY KEY,
      fee_account_id TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK(amount > 0),
      description TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'CASH' CHECK(payment_method IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER')),
      reference_no TEXT,
      status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK(status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'REFUNDED', 'VOIDED')),
      paid_at TEXT NOT NULL DEFAULT (datetime('now')),
      recorded_by TEXT,
      updated_by TEXT,
      edit_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (fee_account_id) REFERENCES fee_accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS timetable_entries (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      batch_id TEXT,
      subject_id TEXT NOT NULL,
      weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      teacher_name TEXT,
      room TEXT,
      is_published INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title_en TEXT NOT NULL,
      title_gu TEXT NOT NULL DEFAULT '',
      title_hi TEXT NOT NULL DEFAULT '',
      body_en TEXT NOT NULL,
      body_gu TEXT NOT NULL DEFAULT '',
      body_hi TEXT NOT NULL DEFAULT '',
      target_scope TEXT NOT NULL DEFAULT 'ALL' CHECK(target_scope IN ('ALL', 'CATEGORY', 'COURSE', 'BATCH')),
      target_id TEXT,
      is_important INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      created_by TEXT,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS announcement_reads (
      announcement_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      read_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (announcement_id, user_id),
      FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      title_en TEXT NOT NULL,
      title_gu TEXT NOT NULL DEFAULT '',
      title_hi TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL DEFAULT 'EVENT' CHECK(event_type IN ('EXAM', 'TEST', 'HOLIDAY', 'SPECIAL_CLASS', 'REVISION', 'EVENT')),
      event_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      description_en TEXT NOT NULL DEFAULT '',
      description_gu TEXT NOT NULL DEFAULT '',
      description_hi TEXT NOT NULL DEFAULT '',
      target_scope TEXT NOT NULL DEFAULT 'ALL' CHECK(target_scope IN ('ALL', 'CATEGORY', 'COURSE', 'BATCH')),
      target_id TEXT,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS study_materials (
      id TEXT PRIMARY KEY,
      title_en TEXT NOT NULL,
      title_gu TEXT NOT NULL DEFAULT '',
      title_hi TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      category_id TEXT,
      course_id TEXT,
      subject_id TEXT,
      batch_id TEXT,
      file_name TEXT NOT NULL,
      storage_key TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL CHECK(file_size > 0),
      is_published INTEGER NOT NULL DEFAULT 1,
      uploaded_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES education_categories(id) ON DELETE SET NULL,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
      FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id TEXT PRIMARY KEY,
      student_user_id TEXT NOT NULL,
      course_id TEXT,
      batch_id TEXT,
      attendance_date TEXT NOT NULL,
      session_label TEXT NOT NULL DEFAULT 'DEFAULT',
      status TEXT NOT NULL CHECK(status IN ('PRESENT', 'ABSENT')),
      note TEXT,
      recorded_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(student_user_id, attendance_date, session_label),
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
      FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      previous_value TEXT,
      new_value TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      value_en TEXT NOT NULL DEFAULT '',
      value_gu TEXT NOT NULL DEFAULT '',
      value_hi TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_student_profiles_course ON student_profiles(course_id);
    CREATE INDEX IF NOT EXISTS idx_student_profiles_batch ON student_profiles(batch_id);
    CREATE INDEX IF NOT EXISTS idx_fee_payments_account ON fee_payments(fee_account_id);
    CREATE INDEX IF NOT EXISTS idx_timetable_course_batch ON timetable_entries(course_id, batch_id);
    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(attendance_date);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
  `);

  // Safe additive migrations for pre-existing Phase 1 databases
  addColumnIfMissing(db, "users", "last_login_at", "TEXT");
  addColumnIfMissing(db, "student_profiles", "address", "TEXT");
  addColumnIfMissing(db, "student_profiles", "guardian_name", "TEXT");
  addColumnIfMissing(db, "student_profiles", "guardian_phone", "TEXT");
  addColumnIfMissing(db, "student_profiles", "avatar_url", "TEXT");
  addColumnIfMissing(db, "announcements", "is_published", "INTEGER NOT NULL DEFAULT 1");
  addColumnIfMissing(db, "announcements", "expires_at", "TEXT");
  addColumnIfMissing(db, "schedules", "is_published", "INTEGER NOT NULL DEFAULT 1");
  addColumnIfMissing(db, "schedules", "description_gu", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "schedules", "description_hi", "TEXT NOT NULL DEFAULT ''");
  // Strict privacy: existing announcements/schedules default to PRIVATE (0)
  addColumnIfMissing(db, "announcements", "is_public", "INTEGER NOT NULL DEFAULT 0");
  addColumnIfMissing(db, "schedules", "is_public", "INTEGER NOT NULL DEFAULT 0");

  // Upgrade fee_payments table if created with legacy Phase 1 CHECK constraint
  const feeCols = getTableColumns(db, "fee_payments");
  if (!feeCols.has("payment_method")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec(`
      CREATE TABLE fee_payments_v2 (
        id TEXT PRIMARY KEY,
        fee_account_id TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK(amount > 0),
        description TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'CASH' CHECK(payment_method IN ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'OTHER')),
        reference_no TEXT,
        status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK(status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'REFUNDED', 'VOIDED')),
        paid_at TEXT NOT NULL DEFAULT (datetime('now')),
        recorded_by TEXT,
        updated_by TEXT,
        edit_reason TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (fee_account_id) REFERENCES fee_accounts(id) ON DELETE CASCADE,
        FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      );
      INSERT INTO fee_payments_v2 (id, fee_account_id, amount, description, status, paid_at, recorded_by, created_at)
      SELECT id, fee_account_id, amount, description, status, paid_at, recorded_by, created_at FROM fee_payments;
      DROP TABLE fee_payments;
      ALTER TABLE fee_payments_v2 RENAME TO fee_payments;
      CREATE INDEX IF NOT EXISTS idx_fee_payments_account ON fee_payments(fee_account_id);
    `);
    db.exec("PRAGMA foreign_keys = ON;");
  }
}

function seedEducationalCatalog(db: DatabaseSync): void {
  const existing = db
    .prepare("SELECT COUNT(*) as count FROM education_categories")
    .get() as { count: number };

  if (existing.count > 0) return;

  const insertCategory = db.prepare(`
    INSERT INTO education_categories (
      id, slug, name_en, name_gu, name_hi, description_en, description_gu, description_hi, icon, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCategory.run(
    "cat-school",
    "school-education",
    "School Education (Std 1–12)",
    "શાળાકીય શિક્ષણ (ધોરણ ૧–૧૨)",
    "विद्यालयी शिक्षा (कक्षा 1–12)",
    "Structured foundation and board-oriented coaching from Standard 1 through Standard 12.",
    "ધોરણ ૧ થી ૧૨ માટે મજબૂત પાયો અને બોર્ડ પરીક્ષાલક્ષી કોચિંગ.",
    "कक्षा 1 से 12 तक मजबूत आधार और बोर्ड परीक्षा-उन्मुख कोचिंग।",
    "school",
    1
  );

  insertCategory.run(
    "cat-commerce",
    "college-commerce",
    "College Commerce",
    "કોલેજ કોમર્સ",
    "कॉलेज कॉमर्स",
    "Undergraduate commerce coaching covering accounting, taxation, finance, and business studies.",
    "એકાઉન્ટિંગ, ટેક્સેશન, ફાઇનાન્સ અને બિઝનેસ સ્ટડીઝ માટે કોલેજ કોમર્સ કોચિંગ.",
    "अकाउंटिंग, टैक्सेशन, फाइनेंस और बिजनेस स्टडीज के लिए कॉलेज कॉमर्स कोचिंग।",
    "commerce",
    2
  );

  insertCategory.run(
    "cat-diploma",
    "diploma",
    "Diploma Courses",
    "ડિપ્લોમા કોર્સ",
    "डिप्लोमा पाठ्यक्रम",
    "Technical and career-focused diploma subject coaching designed for practical mastery.",
    "પ્રાયોગિક નિપુણતા માટે ટેકનિકલ અને કારકિર્દીલક્ષી ડિપ્લોમા વિષયોનું કોચિંગ.",
    "व्यावहारिक दक्षता के लिए तकनीकी और करियर-उन्मुख डिप्लोमा विषयों की कोचिंग।",
    "diploma",
    3
  );

  const insertCourse = db.prepare(`
    INSERT INTO courses (
      id, category_id, code, name_en, name_gu, name_hi, description_en, description_gu, description_hi, level_label, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let std = 1; std <= 12; std++) {
    const levelLabel =
      std <= 5 ? "Primary" : std <= 8 ? "Upper Primary" : std <= 10 ? "Secondary" : "Higher Secondary";
    insertCourse.run(
      `course-std-${std}`,
      "cat-school",
      `STD-${std}`,
      `Standard ${std}`,
      `ધોરણ ${std}`,
      `कक्षा ${std}`,
      `Comprehensive ${levelLabel.toLowerCase()} curriculum with concept clarity and regular practice.`,
      `${levelLabel} સ્તરનો સંપૂર્ણ અભ્યાસક્રમ, સ્પષ્ટ સમજણ અને નિયમિત મહાવરો.`,
      `${levelLabel} स्तर का संपूर्ण पाठ्यक्रम, स्पष्ट समझ और नियमित अभ्यास।`,
      levelLabel,
      std
    );
  }

  const commerceCourses = [
    {
      id: "course-bcom-1",
      code: "BCOM-FY",
      en: "B.Com — First Year",
      gu: "બી.કોમ — પ્રથમ વર્ષ",
      hi: "बी.कॉम — प्रथम वर्ष",
      descEn: "Financial Accounting, Business Economics, Statistics, and Communication Skills.",
      descGu: "નાણાકીય હિસાબ, વ્યાપાર અર્થશાસ્ત્ર, આંકડાશાસ્ત્ર અને સંચાર કૌશલ્ય.",
      descHi: "वित्तीय लेखांकन, व्यावसायिक अर्थशास्त्र, सांख्यिकी और संचार कौशल।",
      level: "Undergraduate",
    },
    {
      id: "course-bcom-2",
      code: "BCOM-SY",
      en: "B.Com — Second Year",
      gu: "બી.કોમ — દ્વિતીય વર્ષ",
      hi: "बी.कॉम — द्वितीय वर्ष",
      descEn: "Corporate Accounting, Cost Accounting, Business Law, and Taxation basics.",
      descGu: "કોર્પોરેટ એકાઉન્ટિંગ, કોસ્ટ એકાઉન્ટિંગ, બિઝનેસ લો અને ટેક્સેશન.",
      descHi: "कॉर्पोरेट अकाउंटिंग, कॉस्ट अकाउंटिंग, बिजनेस लॉ और टैक्सेशन।",
      level: "Undergraduate",
    },
    {
      id: "course-bcom-3",
      code: "BCOM-TY",
      en: "B.Com — Third Year",
      gu: "બી.કોમ — તૃતીય વર્ષ",
      hi: "बी.कॉम — तृतीय वर्ष",
      descEn: "Auditing, Management Accounting, Direct/Indirect Taxation, and Financial Management.",
      descGu: "ઓડિટિંગ, મેનેજમેન્ટ એકાઉન્ટિંગ, ટેક્સેશન અને નાણાકીય સંચાલન.",
      descHi: "ऑडिटिंग, मैनेजमेंट अकाउंटिंग, टैक्सेशन और वित्तीय प्रबंधन।",
      level: "Undergraduate",
    },
  ];

  commerceCourses.forEach((c, idx) => {
    insertCourse.run(c.id, "cat-commerce", c.code, c.en, c.gu, c.hi, c.descEn, c.descGu, c.descHi, c.level, idx + 1);
  });

  const diplomaCourses = [
    {
      id: "course-dip-comp",
      code: "DIP-CE",
      en: "Diploma in Computer Engineering",
      gu: "ડિપ્લોમા ઇન કોમ્પ્યુટર એન્જિનિયરિંગ",
      hi: "कंप्यूटर इंजीनियरिंग डिप्लोमा",
      descEn: "Programming fundamentals, Data Structures, DBMS, and Applied Mathematics.",
      descGu: "પ્રોગ્રામિંગ મૂળભૂત, ડેટા સ્ટ્રક્ચર, DBMS અને એપ્લાઇડ ગણિત.",
      descHi: "प्रोग्रामिंग मूल बातें, डेटा स्ट्रक्चर, DBMS और अनुप्रयुक्त गणित।",
      level: "Technical",
    },
    {
      id: "course-dip-mech",
      code: "DIP-ME",
      en: "Diploma in Mechanical / Core Engineering",
      gu: "ડિપ્લોમા ઇન મિકેનિકલ / કોર એન્જિનિયરિંગ",
      hi: "मैकेनिकल / कोर इंजीनियरिंग डिप्लोमा",
      descEn: "Engineering Drawing, Mechanics, Applied Physics, and Core Mathematics.",
      descGu: "એન્જિનિયરિંગ ડ્રોઇંગ, મિકેનિક્સ, એપ્લાઇડ ફિઝિક્સ અને ગણિત.",
      descHi: "इंजीनियरिंग ड्राइंग, मैकेनिक्स, अनुप्रयुक्त भौतिकी और गणित।",
      level: "Technical",
    },
    {
      id: "course-dip-acc",
      code: "DIP-ACC",
      en: "Diploma in Accounting & Tally",
      gu: "ડિપ્લોમા ઇન એકાઉન્ટિંગ અને ટેલી",
      hi: "अकाउंटिंग और टैली डिप्लोमा",
      descEn: "Practical bookkeeping, GST filing workflows, and computerized accounting.",
      descGu: "પ્રાયોગિક હિસાબ, GST ફાઇલિંગ પ્રક્રિયા અને કોમ્પ્યુટરાઇઝ્ડ એકાઉન્ટિંગ.",
      descHi: "व्यावहारिक बहीखाता, GST फाइलिंग और कंप्यूटरीकृत लेखांकन।",
      level: "Career",
    },
  ];

  diplomaCourses.forEach((c, idx) => {
    insertCourse.run(c.id, "cat-diploma", c.code, c.en, c.gu, c.hi, c.descEn, c.descGu, c.descHi, c.level, idx + 1);
  });
}

export function getDb(): DatabaseSync {
  if (globalForDb.__svcDb) {
    return globalForDb.__svcDb;
  }

  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  initializeSchema(db);
  seedEducationalCatalog(db);

  globalForDb.__svcDb = db;
  return db;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback errors if transaction already aborted
    }
    throw err;
  }
}

export function hasAnyAdmin(): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) as count FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE'")
    .get() as { count: number };
  return row.count > 0;
}
