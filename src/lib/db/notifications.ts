import crypto from "node:crypto";
import { getSql, runInTransaction, type DbClient } from "@/lib/db";
import { dispatchPushForNotifications, type PushDispatchItem } from "@/lib/db/push";
import type { SessionUser } from "@/lib/types";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  normalizeLinkPath,
  sanitizePlainText,
  type NotificationCategory,
  type NotificationPriority,
  type NotificationSettings,
  type RecipientSelectionInput,
  type TargetableRole,
} from "@/lib/notifications";
import type { ChannelDeliveryStatus, NotificationChannel } from "@/lib/notification-channels";

type SqlLike = DbClient;

let schemaCheckCache: { ready: boolean; checkedAt: number } | null = null;
let reliabilityCheckCache: { ready: boolean; checkedAt: number } | null = null;
let pushAcceptanceCheckCache: { ready: boolean; checkedAt: number } | null = null;
const SCHEMA_CACHE_TTL_MS = 60_000;

/**
 * Checks whether Migration 0013 (notification_campaigns, notification_settings,
 * and extended columns on notifications) has been applied in PostgreSQL.
 * Cached briefly to avoid hammering information_schema on every request.
 */
export async function isAdvancedNotificationsReady(sqlOverride?: SqlLike): Promise<boolean> {
  const now = Date.now();
  if (schemaCheckCache && now - schemaCheckCache.checkedAt < SCHEMA_CACHE_TTL_MS) {
    return schemaCheckCache.ready;
  }
  const sql = sqlOverride ?? getSql();
  try {
    const [tables, cols] = await Promise.all([
      sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('notification_campaigns', 'notification_settings')
      `,
      sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'notifications'
          AND column_name IN ('priority', 'campaign_id', 'related_student_user_id', 'delivery_status', 'archived_at')
      `,
    ]);
    const ready = (tables[0]?.count ?? 0) === 2 && (cols[0]?.count ?? 0) === 5;
    schemaCheckCache = { ready, checkedAt: now };
    return ready;
  } catch {
    return false;
  }
}

export function invalidateNotificationsSchemaCache() {
  schemaCheckCache = null;
  reliabilityCheckCache = null;
  pushAcceptanceCheckCache = null;
}

/**
 * Checks whether Migration 0017 ('ACCEPTED_BY_FCM' status in
 * notification_delivery_attempts CHECK constraint) has been applied.
 */
export async function isPushAcceptanceSchemaReady(sqlOverride?: SqlLike): Promise<boolean> {
  const now = Date.now();
  if (pushAcceptanceCheckCache && now - pushAcceptanceCheckCache.checkedAt < SCHEMA_CACHE_TTL_MS) {
    return pushAcceptanceCheckCache.ready;
  }
  const sql = sqlOverride ?? getSql();
  try {
    const rows = await sql<{ def: string }[]>`
      SELECT pg_get_constraintdef(c.oid) AS def
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'notification_delivery_attempts'
        AND c.conname = 'notification_delivery_attempts_status_check'
      LIMIT 1
    `;
    const ready = Boolean(rows[0]?.def && rows[0].def.includes("ACCEPTED_BY_FCM"));
    pushAcceptanceCheckCache = { ready, checkedAt: now };
    return ready;
  } catch {
    return false;
  }
}

/**
 * Checks whether Migration 0016 (idempotency_key, target_roles,
 * notification_delivery_attempts) has been applied in PostgreSQL.
 */
export async function isReliabilitySchemaReady(sqlOverride?: SqlLike): Promise<boolean> {
  const now = Date.now();
  if (reliabilityCheckCache && now - reliabilityCheckCache.checkedAt < SCHEMA_CACHE_TTL_MS) {
    return reliabilityCheckCache.ready;
  }
  const sql = sqlOverride ?? getSql();
  try {
    const [tables, cols] = await Promise.all([
      sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'notification_delivery_attempts'
      `,
      sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'notification_campaigns'
          AND column_name IN ('idempotency_key', 'target_roles')
      `,
    ]);
    const ready = (tables[0]?.count ?? 0) === 1 && (cols[0]?.count ?? 0) === 2;
    reliabilityCheckCache = { ready, checkedAt: now };
    return ready;
  } catch {
    return false;
  }
}

export interface ChannelAttemptRecord {
  notificationId: string;
  channel: NotificationChannel;
  status: ChannelDeliveryStatus;
  providerRef?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

/**
 * Records or updates channel-independent delivery state in `notification_delivery_attempts`.
 * Safely no-ops before Migration 0016 is applied so runtime workflows never fail.
 */
export async function recordChannelDeliveryAttempts(
  txOrSql: SqlLike,
  records: ChannelAttemptRecord[]
): Promise<number> {
  if (records.length === 0) return 0;
  const ready = await isReliabilitySchemaReady(txOrSql);
  if (!ready) return 0;

  const CHUNK_SIZE = 400;
  let written = 0;
  for (let i = 0; i < records.length; i += CHUNK_SIZE) {
    const chunk = records.slice(i, i + CHUNK_SIZE);
    const ids = chunk.map(() => crypto.randomUUID());
    const notifIds = chunk.map((r) => r.notificationId);
    const channels = chunk.map((r) => r.channel);
    const statuses = chunk.map((r) => r.status);
    const refs = chunk.map((r) => r.providerRef ?? null);
    const errCodes = chunk.map((r) => r.errorCode ?? null);
    const errMsgs = chunk.map((r) => (r.errorMessage ? r.errorMessage.slice(0, 220) : null));

    const res = await txOrSql<{ id: string }[]>`
      INSERT INTO notification_delivery_attempts (
        id, notification_id, channel, status, provider_ref, error_code, error_message, last_attempt_at, updated_at
      )
      SELECT id, notification_id, channel, status, provider_ref, error_code, error_message, NOW(), NOW()
      FROM unnest(
        ${ids}::text[],
        ${notifIds}::text[],
        ${channels}::text[],
        ${statuses}::text[],
        ${refs}::text[],
        ${errCodes}::text[],
        ${errMsgs}::text[]
      ) AS t(id, notification_id, channel, status, provider_ref, error_code, error_message)
      ON CONFLICT (notification_id, channel) DO UPDATE SET
        status = EXCLUDED.status,
        attempt_count = notification_delivery_attempts.attempt_count + 1,
        provider_ref = COALESCE(EXCLUDED.provider_ref, notification_delivery_attempts.provider_ref),
        error_code = EXCLUDED.error_code,
        error_message = EXCLUDED.error_message,
        last_attempt_at = NOW(),
        updated_at = NOW()
      RETURNING id
    `;
    written += res.length;
  }
  return written;
}

/**
 * Updates IN_APP delivery ledger entry to READ without affecting PUSH/SMS rows.
 */
export async function markInAppDeliveryRead(
  sqlOverride: SqlLike,
  recipientUserId: string,
  notificationId?: string
): Promise<void> {
  const ready = await isReliabilitySchemaReady(sqlOverride);
  if (!ready) return;
  try {
    if (notificationId) {
      await sqlOverride`
        UPDATE notification_delivery_attempts da
        SET status = 'READ', updated_at = NOW()
        FROM notifications n
        WHERE da.notification_id = n.id
          AND da.channel = 'IN_APP'
          AND n.recipient_user_id = ${recipientUserId}
          AND n.id = ${notificationId}
      `;
    } else {
      await sqlOverride`
        UPDATE notification_delivery_attempts da
        SET status = 'READ', updated_at = NOW()
        FROM notifications n
        WHERE da.notification_id = n.id
          AND da.channel = 'IN_APP'
          AND n.recipient_user_id = ${recipientUserId}
          AND n.is_read = TRUE
          AND da.status <> 'READ'
      `;
    }
  } catch {
    // Non-fatal ledger sync
  }
}

export interface BulkNotificationRow {
  recipientUserId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  linkPath?: string | null;
  priority?: NotificationPriority;
  campaignId?: string | null;
  relatedStudentUserId?: string | null;
  senderUserId?: string | null;
  sourceType?: string | null;
  sourceId?: string | null;
  dedupeKey?: string | null;
  deliveryStatus?: "QUEUED" | "DELIVERED" | "FAILED";
}

/**
 * High-performance bulk notification insert in chunks of 400 rows.
 * Uses `ON CONFLICT (dedupe_key) DO NOTHING` for idempotency.
 * Works both before and after Migration 0013 is applied!
 */
export async function createBulkNotifications(
  txOrSql: SqlLike,
  rows: BulkNotificationRow[]
): Promise<{ inserted: number; skipped: number; insertedItems: PushDispatchItem[] }> {
  if (rows.length === 0) return { inserted: 0, skipped: 0, insertedItems: [] };

  const advancedReady = await isAdvancedNotificationsReady(txOrSql);
  const CHUNK_SIZE = 400;
  let inserted = 0;
  const insertedItems: PushDispatchItem[] = [];

  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const ids = chunk.map(() => crypto.randomUUID());
    const recipients = chunk.map((r) => r.recipientUserId);
    const categories = chunk.map((r) =>
      advancedReady ? r.category : mapToLegacyCategory(r.category)
    );
    const titles = chunk.map((r) => sanitizePlainText(r.title, 180));
    const bodies = chunk.map((r) => sanitizePlainText(r.body, 4000));
    const links = chunk.map((r) => normalizeLinkPath(r.linkPath));
    const dedupes = chunk.map((r) => r.dedupeKey ?? null);

    if (advancedReady) {
      const priorities = chunk.map((r) => r.priority ?? "NORMAL");
      const campaigns = chunk.map((r) => r.campaignId ?? null);
      const relatedStudents = chunk.map((r) => r.relatedStudentUserId ?? null);
      const senders = chunk.map((r) => r.senderUserId ?? null);
      const sourceTypes = chunk.map((r) => r.sourceType ?? null);
      const sourceIds = chunk.map((r) => r.sourceId ?? null);
      const statuses = chunk.map((r) => r.deliveryStatus ?? "DELIVERED");

      const res = await txOrSql<{ id: string }[]>`
        INSERT INTO notifications (
          id, recipient_user_id, category, title, body, link_path, dedupe_key,
          priority, campaign_id, related_student_user_id, sender_user_id,
          source_type, source_id, delivery_status
        )
        SELECT * FROM unnest(
          ${ids}::text[],
          ${recipients}::text[],
          ${categories}::text[],
          ${titles}::text[],
          ${bodies}::text[],
          ${links}::text[],
          ${dedupes}::text[],
          ${priorities}::text[],
          ${campaigns}::text[],
          ${relatedStudents}::text[],
          ${senders}::text[],
          ${sourceTypes}::text[],
          ${sourceIds}::text[],
          ${statuses}::text[]
        )
        ON CONFLICT (dedupe_key) DO NOTHING
        RETURNING id
      `;
      inserted += res.length;
      const insertedSet = new Set(res.map((r) => r.id));
      for (let j = 0; j < chunk.length; j += 1) {
        if (insertedSet.has(ids[j])) {
          insertedItems.push({
            notificationId: ids[j],
            recipientUserId: recipients[j],
            category: chunk[j].category,
            priority: chunk[j].priority ?? "NORMAL",
            title: titles[j],
            body: bodies[j],
            linkPath: links[j],
          });
        }
      }
    } else {
      const res = await txOrSql<{ id: string }[]>`
        INSERT INTO notifications (
          id, recipient_user_id, category, title, body, link_path, dedupe_key
        )
        SELECT * FROM unnest(
          ${ids}::text[],
          ${recipients}::text[],
          ${categories}::text[],
          ${titles}::text[],
          ${bodies}::text[],
          ${links}::text[],
          ${dedupes}::text[]
        )
        ON CONFLICT (dedupe_key) DO NOTHING
        RETURNING id
      `;
      inserted += res.length;
      const insertedSet = new Set(res.map((r) => r.id));
      for (let j = 0; j < chunk.length; j += 1) {
        if (insertedSet.has(ids[j])) {
          insertedItems.push({
            notificationId: ids[j],
            recipientUserId: recipients[j],
            category: chunk[j].category,
            priority: chunk[j].priority ?? "NORMAL",
            title: titles[j],
            body: bodies[j],
            linkPath: links[j],
          });
        }
      }
    }
  }

  return { inserted, skipped: rows.length - inserted, insertedItems };
}

function mapToLegacyCategory(cat: NotificationCategory): string {
  switch (cat) {
    case "GENERAL":
    case "EVENT":
    case "HOLIDAY":
    case "IMPORTANT":
    case "EMERGENCY":
    case "OTHER":
      return "ANNOUNCEMENT";
    case "HOMEWORK":
      return "ASSIGNMENT";
    case "TIMETABLE":
      return "SCHEDULE";
    case "FEE_REMINDER":
      return "FEE";
    case "MATERIAL":
      return "SYSTEM";
    default:
      return cat;
  }
}

export interface ResolvedRecipientStudent {
  userId: string;
  fullName: string;
  studentCode: string;
  courseId: string | null;
  courseName: string | null;
  batchId: string | null;
  batchName: string | null;
}

export interface ResolvedParentRecipient {
  parentUserId: string;
  relatedStudentUserId: string;
  relatedStudentName: string;
}

export interface ResolvedRoleRecipient {
  userId: string;
  fullName: string;
  role: TargetableRole;
}

export interface ResolveRecipientsResult {
  students: ResolvedRecipientStudent[];
  parents: ResolvedParentRecipient[];
  roleUsers: ResolvedRoleRecipient[];
  totalUniqueUsers: number;
  excludedCount: number;
  invalidStudentCount: number;
  selectedCourses: { id: string; name: string }[];
  selectedBatches: { id: string; name: string }[];
  selectedRoles: TargetableRole[];
  targetMode: "ALL_STUDENTS" | "SELECTED" | "COMBINED";
}

/**
 * Server-authoritative recipient resolver.
 * - ADMIN / OWNER can target all active students, any active non-Diploma course,
 *   batch, individual students, or eligible roles (STUDENT, TEACHER, ADMIN, OWNER).
 * - TEACHER cannot use `allStudents` or `roles`, and every selected course/batch/student
 *   is strictly filtered against active `teacher_assignments`.
 * - Never trusts client-computed counts or arbitrary unauthorized student IDs.
 * - Eliminates duplicate recipient users across overlapping groups.
 */
export async function resolveRecipientsForActor(
  actor: SessionUser,
  selection: RecipientSelectionInput
): Promise<{ result?: ResolveRecipientsResult; error?: string; status?: number }> {
  const isAdmin = actor.role === "OWNER" || actor.role === "ADMIN";
  const isTeacher = actor.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return { error: "forbidden", status: 403 };
  }

  const allStudents = Boolean(selection.allStudents);
  const courseIds = Array.from(new Set(selection.courseIds ?? []));
  const batchIds = Array.from(new Set(selection.batchIds ?? []));
  const studentUserIds = Array.from(new Set(selection.studentUserIds ?? []));
  const roles = Array.from(new Set(selection.roles ?? [])) as TargetableRole[];
  const includeParents = Boolean(selection.includeParents);

  if (isTeacher && allStudents) {
    return { error: "teacherCannotBroadcastAll", status: 403 };
  }
  if (isTeacher && roles.length > 0) {
    return { error: "teacherCannotTargetRoles", status: 403 };
  }

  if (
    !allStudents &&
    courseIds.length === 0 &&
    batchIds.length === 0 &&
    studentUserIds.length === 0 &&
    roles.length === 0
  ) {
    return { error: "noRecipientsSelected", status: 400 };
  }

  const sql = getSql();
  let allowedCourseIds: Set<string> | null = null;
  let teacherAssignments: { course_id: string; batch_id: string | null }[] = [];

  // Validate courses & batches against active non-Diploma catalog for ALL callers
  if (courseIds.length > 0) {
    const validCourses = await sql<{ id: string; category_id: string; category_slug: string }[]>`
      SELECT c.id, c.category_id, ec.slug AS category_slug
      FROM courses c
      JOIN education_categories ec ON ec.id = c.category_id
      WHERE c.id = ANY(${courseIds}::text[])
        AND c.is_active = TRUE
        AND ec.is_active = TRUE
        AND ec.id <> 'cat-diploma'
        AND LOWER(ec.slug) <> 'diploma'
    `;
    if (validCourses.length !== courseIds.length) {
      return { error: "invalidCourseTarget", status: 400 };
    }
  }

  if (batchIds.length > 0) {
    const bRows = await sql<{ id: string; course_id: string; category_id: string; category_slug: string }[]>`
      SELECT b.id, b.course_id, ec.id AS category_id, ec.slug AS category_slug
      FROM batches b
      JOIN courses c ON c.id = b.course_id
      JOIN education_categories ec ON ec.id = c.category_id
      WHERE b.id = ANY(${batchIds}::text[])
        AND b.is_active = TRUE
        AND c.is_active = TRUE
        AND ec.id <> 'cat-diploma'
        AND LOWER(ec.slug) <> 'diploma'
    `;
    if (bRows.length !== batchIds.length) {
      return { error: "invalidBatchTarget", status: 400 };
    }
  }

  if (isTeacher) {
    teacherAssignments = await sql<{ course_id: string; batch_id: string | null }[]>`
      SELECT course_id, batch_id
      FROM teacher_assignments
      WHERE teacher_user_id = ${actor.id} AND is_active = TRUE
    `;
    allowedCourseIds = new Set(teacherAssignments.map((a) => a.course_id));
    if (teacherAssignments.length === 0) {
      return { error: "noAuthorizedAssignments", status: 403 };
    }

    // Reject unauthorized course targeting explicitly
    for (const cid of courseIds) {
      if (!allowedCourseIds.has(cid)) {
        return { error: "unauthorizedCourseTarget", status: 403 };
      }
    }
    if (batchIds.length > 0) {
      const bRows = await sql<{ id: string; course_id: string }[]>`
        SELECT id, course_id FROM batches WHERE id = ANY(${batchIds}::text[])
      `;
      for (const b of bRows) {
        const ok = teacherAssignments.some(
          (ta) => ta.course_id === b.course_id && (!ta.batch_id || ta.batch_id === b.id)
        );
        if (!ok) return { error: "unauthorizedBatchTarget", status: 403 };
      }
    }
  }

  const wantsStudents =
    (allStudents && isAdmin) ||
    courseIds.length > 0 ||
    batchIds.length > 0 ||
    studentUserIds.length > 0;

  // Query eligible active students matching ANY selected criterion (union, automatically deduped by user.id)
  const studentRows = wantsStudents
    ? await sql<
        {
          user_id: string;
          full_name: string;
          student_code: string;
          course_id: string | null;
          course_name: string | null;
          batch_id: string | null;
          batch_name: string | null;
        }[]
      >`
        SELECT DISTINCT
          u.id AS user_id,
          u.full_name,
          sp.student_code,
          sp.course_id,
          c.name_en AS course_name,
          sp.batch_id,
          b.name AS batch_name
        FROM users u
        JOIN student_profiles sp ON sp.user_id = u.id
        LEFT JOIN courses c ON c.id = sp.course_id
        LEFT JOIN batches b ON b.id = sp.batch_id
        WHERE u.role = 'STUDENT'
          AND u.status = 'ACTIVE'
          AND (
            ${allStudents && isAdmin}
            OR (${courseIds.length > 0} AND sp.course_id = ANY(${courseIds}::text[]))
            OR (${batchIds.length > 0} AND sp.batch_id = ANY(${batchIds}::text[]))
            OR (${studentUserIds.length > 0} AND u.id = ANY(${studentUserIds}::text[]))
          )
        ORDER BY u.full_name ASC
      `
    : [];

  let eligibleStudents: (typeof studentRows)[number][] = studentRows;
  let excludedCount = 0;
  let invalidStudentCount = 0;

  if (isTeacher) {
    const filtered = studentRows.filter((st) =>
      teacherAssignments.some(
        (ta) => ta.course_id === st.course_id && (!ta.batch_id || ta.batch_id === st.batch_id)
      )
    );
    excludedCount += studentRows.length - filtered.length;
    eligibleStudents = filtered;
  }

  // Count explicitly requested student IDs that weren't active/eligible
  if (studentUserIds.length > 0) {
    const matchedIds = new Set(eligibleStudents.map((s) => s.user_id));
    const missingExplicit = studentUserIds.filter((id) => !matchedIds.has(id)).length;
    if (isTeacher && missingExplicit > 0) {
      return { error: "unauthorizedStudentTarget", status: 403 };
    }
    invalidStudentCount = missingExplicit;
    excludedCount += missingExplicit;
  }

  const students: ResolvedRecipientStudent[] = eligibleStudents.map((s) => ({
    userId: s.user_id,
    fullName: s.full_name,
    studentCode: s.student_code,
    courseId: s.course_id,
    courseName: s.course_name,
    batchId: s.batch_id,
    batchName: s.batch_name,
  }));

  // Optionally resolve active users matching targeted roles (ADMIN/OWNER only)
  let roleUsers: ResolvedRoleRecipient[] = [];
  if (isAdmin && roles.length > 0) {
    const roleRows = await sql<{ id: string; full_name: string; role: TargetableRole }[]>`
      SELECT id, full_name, role
      FROM users
      WHERE status = 'ACTIVE'
        AND role = ANY(${roles}::text[])
      ORDER BY role ASC, full_name ASC
    `;
    const studentIdSet = new Set(students.map((s) => s.userId));
    roleUsers = roleRows
      .filter((r) => !studentIdSet.has(r.id))
      .map((r) => ({ userId: r.id, fullName: r.full_name, role: r.role }));
  }

  // Optionally resolve VERIFIED linked parents for the matched students
  let parents: ResolvedParentRecipient[] = [];
  if (includeParents && students.length > 0) {
    const studentIds = students.map((s) => s.userId);
    const parentRows = await sql<
      {
        parent_user_id: string;
        student_user_id: string;
        student_name: string;
      }[]
    >`
      SELECT DISTINCT
        l.parent_user_id,
        l.student_user_id,
        su.full_name AS student_name
      FROM parent_student_links l
      JOIN users pu ON pu.id = l.parent_user_id AND pu.status = 'ACTIVE' AND pu.role = 'PARENT'
      JOIN users su ON su.id = l.student_user_id
      WHERE l.is_verified = TRUE
        AND l.student_user_id = ANY(${studentIds}::text[])
      ORDER BY su.full_name ASC
    `;
    parents = parentRows.map((p) => ({
      parentUserId: p.parent_user_id,
      relatedStudentUserId: p.student_user_id,
      relatedStudentName: p.student_name,
    }));
  }

  const uniqueUserIds = new Set<string>();
  for (const s of students) uniqueUserIds.add(s.userId);
  for (const r of roleUsers) uniqueUserIds.add(r.userId);
  for (const p of parents) uniqueUserIds.add(p.parentUserId);

  const [selectedCourses, selectedBatches] = await Promise.all([
    courseIds.length > 0
      ? sql<{ id: string; name: string }[]>`
          SELECT id, name_en AS name FROM courses WHERE id = ANY(${courseIds}::text[]) ORDER BY name_en ASC
        `
      : Promise.resolve([]),
    batchIds.length > 0
      ? sql<{ id: string; name: string }[]>`
          SELECT id, name FROM batches WHERE id = ANY(${batchIds}::text[]) ORDER BY name ASC
        `
      : Promise.resolve([]),
  ]);

  const groupsUsed =
    (courseIds.length > 0 ? 1 : 0) +
    (batchIds.length > 0 ? 1 : 0) +
    (studentUserIds.length > 0 ? 1 : 0) +
    (roles.length > 0 ? 1 : 0);
  const targetMode: "ALL_STUDENTS" | "SELECTED" | "COMBINED" =
    allStudents && roles.length === 0 && courseIds.length === 0 && batchIds.length === 0 && studentUserIds.length === 0
      ? "ALL_STUDENTS"
      : groupsUsed > 1 || (allStudents && roles.length > 0)
      ? "COMBINED"
      : "SELECTED";

  return {
    result: {
      students,
      parents,
      roleUsers,
      totalUniqueUsers: uniqueUserIds.size,
      excludedCount,
      invalidStudentCount,
      selectedCourses,
      selectedBatches,
      selectedRoles: roles,
      targetMode,
    },
  };
}

/**
 * Reads singleton notification_settings row safely (returns defaults before Migration 0013).
 */
export async function getNotificationSettings(sqlOverride?: SqlLike): Promise<NotificationSettings> {
  const sql = sqlOverride ?? getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  if (!ready) return { ...DEFAULT_NOTIFICATION_SETTINGS };

  try {
    const rows = await sql<
      {
        auto_announcement: boolean;
        auto_exam: boolean;
        auto_result: boolean;
        auto_assignment: boolean;
        auto_attendance_absent: boolean;
        auto_timetable: boolean;
        auto_material: boolean;
        auto_payment: boolean;
        notify_parents_on_absent: boolean;
        notify_parents_on_result: boolean;
        notify_parents_on_payment: boolean;
      }[]
    >`SELECT * FROM notification_settings WHERE id = 'default' LIMIT 1`;
    const r = rows[0];
    if (!r) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    return {
      autoAnnouncement: r.auto_announcement,
      autoExam: r.auto_exam,
      autoResult: r.auto_result,
      autoAssignment: r.auto_assignment,
      autoAttendanceAbsent: r.auto_attendance_absent,
      autoTimetable: r.auto_timetable,
      autoMaterial: r.auto_material,
      autoPayment: r.auto_payment,
      notifyParentsOnAbsent: r.notify_parents_on_absent,
      notifyParentsOnResult: r.notify_parents_on_result,
      notifyParentsOnPayment: r.notify_parents_on_payment,
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export interface ModuleEventNotificationInput {
  settingKey:
    | "autoAnnouncement"
    | "autoExam"
    | "autoResult"
    | "autoAssignment"
    | "autoAttendanceAbsent"
    | "autoTimetable"
    | "autoMaterial"
    | "autoPayment";
  parentSettingKey?: "notifyParentsOnAbsent" | "notifyParentsOnResult" | "notifyParentsOnPayment";
  category: NotificationCategory;
  priority?: NotificationPriority;
  title: string;
  body: string;
  linkPath: string;
  sourceType: string;
  sourceId: string;
  senderUserId?: string | null;
  target: {
    allStudents?: boolean;
    courseId?: string | null;
    batchId?: string | null;
    studentUserIds?: string[];
  };
  dedupePrefix: string;
}

/**
 * Safely emits idempotent automatic notifications after core academic/fee events commit.
 * NEVER throws — failures here must not roll back or break core institute workflows.
 */
export async function emitModuleEventNotification(
  input: ModuleEventNotificationInput
): Promise<number> {
  try {
    const sql = getSql();
    const settings = await getNotificationSettings(sql);
    if (!settings[input.settingKey]) return 0;

    const studentRows = await sql<{ user_id: string; full_name: string }[]>`
      SELECT DISTINCT u.id AS user_id, u.full_name
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      WHERE u.role = 'STUDENT'
        AND u.status = 'ACTIVE'
        AND (
          ${Boolean(input.target.allStudents)}
          OR (
            ${Boolean(input.target.courseId)}
            AND sp.course_id = ${input.target.courseId ?? ""}
            AND (${input.target.batchId ?? ""} = '' OR sp.batch_id = ${input.target.batchId ?? ""})
          )
          OR (
            ${(input.target.studentUserIds?.length ?? 0) > 0}
            AND u.id = ANY(${input.target.studentUserIds ?? []}::text[])
          )
        )
    `;
    if (studentRows.length === 0) return 0;

    const rows: BulkNotificationRow[] = studentRows.map((st) => ({
      recipientUserId: st.user_id,
      category: input.category,
      priority: input.priority ?? "NORMAL",
      title: input.title,
      body: input.body,
      linkPath: input.linkPath,
      senderUserId: input.senderUserId ?? null,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      dedupeKey: `${input.dedupePrefix}:S:${st.user_id}`,
    }));

    // Optionally notify verified linked parents (with related_student_user_id set for child filtering)
    if (input.parentSettingKey && settings[input.parentSettingKey]) {
      const sIds = studentRows.map((s) => s.user_id);
      const parentRows = await sql<
        { parent_user_id: string; student_user_id: string; student_name: string }[]
      >`
        SELECT DISTINCT l.parent_user_id, l.student_user_id, su.full_name AS student_name
        FROM parent_student_links l
        JOIN users pu ON pu.id = l.parent_user_id AND pu.status = 'ACTIVE' AND pu.role = 'PARENT'
        JOIN users su ON su.id = l.student_user_id
        WHERE l.is_verified = TRUE
          AND l.student_user_id = ANY(${sIds}::text[])
      `;
      const parentLinkPath = input.linkPath.startsWith("/student/")
        ? input.linkPath.replace("/student/", "/parent/")
        : "/notifications";
      for (const p of parentRows) {
        rows.push({
          recipientUserId: p.parent_user_id,
          category: input.category,
          priority: input.priority ?? "NORMAL",
          title: `${input.title} (${p.student_name})`,
          body: input.body,
          linkPath: parentLinkPath,
          relatedStudentUserId: p.student_user_id,
          senderUserId: input.senderUserId ?? null,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          dedupeKey: `${input.dedupePrefix}:P:${p.parent_user_id}:${p.student_user_id}`,
        });
      }
    }

    let inserted = 0;
    let pushedItems: PushDispatchItem[] = [];
    await runInTransaction(async (tx) => {
      const res = await createBulkNotifications(tx, rows);
      inserted = res.inserted;
      pushedItems = res.insertedItems;
      if (pushedItems.length > 0) {
        await recordChannelDeliveryAttempts(
          tx,
          pushedItems.map((it) => ({
            notificationId: it.notificationId,
            channel: "IN_APP" as const,
            status: "DELIVERED" as const,
          }))
        );
      }
    });

    // Dispatch FCM pushes after DB commit (STUDENT/TEACHER/ADMIN/OWNER only; PARENT filtered inside)
    if (pushedItems.length > 0) {
      await dispatchPushForNotifications(pushedItems).catch(() => {});
    }

    return inserted;
  } catch {
    return 0;
  }
}
