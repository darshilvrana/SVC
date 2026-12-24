import { getDb } from "@/lib/db";
import type { LocalizedText } from "@/lib/types";

export interface PublicSiteContentMap {
  heroTitle?: LocalizedText;
  heroSubtitle?: LocalizedText;
  aboutIntro?: LocalizedText;
  contactPhone?: LocalizedText;
  contactEmail?: LocalizedText;
  contactAddress?: LocalizedText;
  officeTimings?: LocalizedText;
  mapsUrl?: LocalizedText;
  whatsappUrl?: LocalizedText;
  [key: string]: LocalizedText | undefined;
}

export function getPublicSiteContent(): PublicSiteContentMap {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT key, value_en, value_gu, value_hi
       FROM site_content
       WHERE is_published = 1`
    )
    .all() as { key: string; value_en: string; value_gu: string; value_hi: string }[];

  const map: PublicSiteContentMap = {};
  for (const r of rows) {
    map[r.key] = { en: r.value_en, gu: r.value_gu, hi: r.value_hi };
  }
  return map;
}

export function getPublicAnnouncements(limit = 30) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, title_en, title_gu, title_hi, body_en, body_gu, body_hi, is_important, published_at
       FROM announcements
       WHERE is_public = 1
         AND is_published = 1
         AND target_scope = 'ALL'
         AND (expires_at IS NULL OR expires_at = '' OR expires_at >= date('now'))
       ORDER BY is_important DESC, published_at DESC
       LIMIT ?`
    )
    .all(limit) as {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    body_en: string;
    body_gu: string;
    body_hi: string;
    is_important: number;
    published_at: string;
  }[];
  return rows.map((r) => ({ ...r }));
}

export function getPublicEvents(limit = 30) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, title_en, title_gu, title_hi, event_type, event_date, start_time, end_time,
              description_en, description_gu, description_hi
       FROM schedules
       WHERE is_public = 1
         AND is_published = 1
         AND target_scope = 'ALL'
       ORDER BY event_date ASC
       LIMIT ?`
    )
    .all(limit) as {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    event_type: string;
    event_date: string;
    start_time: string | null;
    end_time: string | null;
    description_en: string;
    description_gu: string;
    description_hi: string;
  }[];
  return rows.map((r) => ({ ...r }));
}

export function getPublicCourseBySlug(slug: string) {
  const db = getDb();
  const normalized = decodeURIComponent(slug).trim().toLowerCase();

  const course = db
    .prepare(
      `SELECT c.id, c.code, c.name_en, c.name_gu, c.name_hi,
              c.description_en, c.description_gu, c.description_hi, c.level_label,
              ec.slug as category_slug, ec.name_en as category_en, ec.name_gu as category_gu, ec.name_hi as category_hi
       FROM courses c
       JOIN education_categories ec ON ec.id = c.category_id
       WHERE c.is_active = 1
         AND ec.is_active = 1
         AND (lower(c.code) = ? OR lower(c.id) = ?)
       LIMIT 1`
    )
    .get(normalized, normalized) as
    | {
        id: string;
        code: string;
        name_en: string;
        name_gu: string;
        name_hi: string;
        description_en: string;
        description_gu: string;
        description_hi: string;
        level_label: string;
        category_slug: string;
        category_en: string;
        category_gu: string;
        category_hi: string;
      }
    | undefined;

  if (!course) return null;

  const subjects = db
    .prepare(
      `SELECT id, code, name_en, name_gu, name_hi
       FROM subjects
       WHERE course_id = ? AND is_active = 1
       ORDER BY name_en ASC`
    )
    .all(course.id) as {
    id: string;
    code: string;
    name_en: string;
    name_gu: string;
    name_hi: string;
  }[];

  return { course: { ...course }, subjects: subjects.map((s) => ({ ...s })) };
}
