import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

const localizedField = z.object({
  en: z.string().max(1000).default(""),
  gu: z.string().max(1000).default(""),
  hi: z.string().max(1000).default(""),
});

const siteContentSchema = z.object({
  entries: z.record(z.string().min(1).max(60), localizedField),
});

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql<
    { key: string; value_en: string; value_gu: string; value_hi: string }[]
  >`SELECT key, value_en, value_gu, value_hi FROM site_content`;

  const entries: Record<string, { en: string; gu: string; hi: string }> = {};
  for (const r of rows) {
    entries[r.key] = { en: r.value_en, gu: r.value_gu, hi: r.value_hi };
  }

  return NextResponse.json({ entries });
}

export async function PUT(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = siteContentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const allowedKeys = new Set([
    "heroTitle",
    "heroSubtitle",
    "aboutIntro",
    "contactPhone",
    "contactEmail",
    "contactAddress",
    "officeTimings",
    "mapsUrl",
    "whatsappUrl",
  ]);

  await runInTransaction(async (tx) => {
    for (const [key, val] of Object.entries(parsed.data.entries)) {
      if (!allowedKeys.has(key)) continue;
      await tx`
        INSERT INTO site_content (key, value_en, value_gu, value_hi, is_published, updated_by, updated_at)
        VALUES (${key}, ${val.en.trim()}, ${val.gu.trim()}, ${val.hi.trim()}, TRUE, ${auth.user.id}, NOW())
        ON CONFLICT (key) DO UPDATE SET
          value_en = EXCLUDED.value_en,
          value_gu = EXCLUDED.value_gu,
          value_hi = EXCLUDED.value_hi,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
      `;
    }
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "SITE_CONTENT_UPDATED",
      entityType: "SITE_CONTENT",
      entityId: "public",
    });
  });

  return NextResponse.json({ ok: true });
}
