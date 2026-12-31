import { getSql, isDatabaseConfigured } from "@/lib/db";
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

export async function getPublicSiteContent(): Promise<PublicSiteContentMap> {
  if (!isDatabaseConfigured()) return {};
  try {
    const sql = getSql();
    const rows = await sql<
      { key: string; value_en: string; value_gu: string; value_hi: string }[]
    >`
      SELECT key, value_en, value_gu, value_hi
      FROM site_content
      WHERE is_published = TRUE
    `;
    const map: PublicSiteContentMap = {};
    for (const r of rows) {
      map[r.key] = { en: r.value_en, gu: r.value_gu, hi: r.value_hi };
    }
    return map;
  } catch {
    return {};
  }
}

export async function getPublicAnnouncements(limit = 30) {
  if (!isDatabaseConfigured()) return [];
  try {
    const sql = getSql();
    const rows = await sql<
      {
        id: string;
        title_en: string;
        title_gu: string;
        title_hi: string;
        body_en: string;
        body_gu: string;
        body_hi: string;
        is_important: boolean;
        published_at: Date | string;
      }[]
    >`
      SELECT id, title_en, title_gu, title_hi, body_en, body_gu, body_hi, is_important, published_at
      FROM announcements
      WHERE is_public = TRUE
        AND is_published = TRUE
        AND target_scope = 'ALL'
        AND (expires_at IS NULL OR expires_at >= CURRENT_DATE)
      ORDER BY is_important DESC, published_at DESC
      LIMIT ${limit}
    `;
    return rows.map((r) => ({
      ...r,
      is_important: r.is_important ? 1 : 0,
      published_at: new Date(r.published_at).toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getPublicEvents(limit = 30) {
  if (!isDatabaseConfigured()) return [];
  try {
    const sql = getSql();
    const rows = await sql<
      {
        id: string;
        title_en: string;
        title_gu: string;
        title_hi: string;
        event_type: string;
        event_date: Date | string;
        start_time: string | null;
        end_time: string | null;
        description_en: string;
        description_gu: string;
        description_hi: string;
      }[]
    >`
      SELECT id, title_en, title_gu, title_hi, event_type, event_date, start_time, end_time,
             description_en, description_gu, description_hi
      FROM schedules
      WHERE is_public = TRUE
        AND is_published = TRUE
        AND target_scope = 'ALL'
      ORDER BY event_date ASC
      LIMIT ${limit}
    `;
    return rows.map((r) => ({
      ...r,
      event_date:
        r.event_date instanceof Date
          ? r.event_date.toISOString().slice(0, 10)
          : String(r.event_date).slice(0, 10),
    }));
  } catch {
    return [];
  }
}

export async function getPublicCourseBySlug(slug: string) {
  if (!isDatabaseConfigured()) return null;
  const sql = getSql();
  const normalized = decodeURIComponent(slug).trim().toLowerCase();

  const courses = await sql<
    {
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
    }[]
  >`
    SELECT c.id, c.code, c.name_en, c.name_gu, c.name_hi,
           c.description_en, c.description_gu, c.description_hi, c.level_label,
           ec.slug AS category_slug, ec.name_en AS category_en, ec.name_gu AS category_gu, ec.name_hi AS category_hi
    FROM courses c
    JOIN education_categories ec ON ec.id = c.category_id
    WHERE c.is_active = TRUE
      AND ec.is_active = TRUE
      AND ec.id <> 'cat-diploma'
      AND LOWER(ec.slug) <> 'diploma'
      AND (LOWER(c.code) = ${normalized} OR LOWER(c.id) = ${normalized})
    LIMIT 1
  `;

  const course = courses[0];
  if (!course) return null;

  const subjects = await sql<
    { id: string; code: string; name_en: string; name_gu: string; name_hi: string }[]
  >`
    SELECT id, code, name_en, name_gu, name_hi
    FROM subjects
    WHERE course_id = ${course.id} AND is_active = TRUE
    ORDER BY name_en ASC
  `;

  return { course: { ...course }, subjects: subjects.map((s) => ({ ...s })) };
}
