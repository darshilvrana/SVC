import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { isSmsSchemaReady, validateAndSaveSmsTemplate } from "@/lib/db/sms";
import {
  calculateSmsSegments,
  extractTemplatePlaceholders,
  smsTemplateCreateSchema,
  smsTemplateUpdateSchema,
} from "@/lib/sms/core";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  if (!(await isSmsSchemaReady(sql))) {
    return NextResponse.json({ schemaReady: false, items: [] });
  }

  const rows = await sql<
    {
      id: string;
      code: string;
      name: string;
      category: string;
      locale: string;
      body: string;
      is_active: boolean;
      updated_at: Date | string;
    }[]
  >`
    SELECT id, code, name, category, locale, body, is_active, updated_at
    FROM sms_templates
    ORDER BY category ASC, locale ASC, name ASC
  `;

  return NextResponse.json({
    schemaReady: true,
    items: rows.map((r) => {
      const seg = calculateSmsSegments(r.body);
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        category: r.category,
        locale: r.locale,
        body: r.body,
        isActive: r.is_active,
        placeholders: extractTemplatePlaceholders(r.body),
        charCount: seg.charCount,
        segmentCount: seg.segmentCount,
        encoding: seg.encoding,
        updatedAt: toIsoStringSafe(r.updated_at),
      };
    }),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = smsTemplateCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  try {
    const res = await validateAndSaveSmsTemplate({
      ...parsed.data,
      actorUserId: auth.user.id,
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: res.error, invalidPlaceholders: "invalidPlaceholders" in res ? res.invalidPlaceholders : [] },
        { status: res.error === "migrationPending" ? 503 : 400 }
      );
    }
    return NextResponse.json({ ok: true, id: res.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "duplicateOrInvalidTemplate" }, { status: 409 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = smsTemplateUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const sql = getSql();
  const existingRows = await sql<
    { id: string; name: string; category: string; locale: string; body: string; is_active: boolean }[]
  >`SELECT id, name, category, locale, body, is_active FROM sms_templates WHERE id = ${parsed.data.id} LIMIT 1`;
  const existing = existingRows[0];
  if (!existing) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const d = parsed.data;
  const res = await validateAndSaveSmsTemplate({
    id: existing.id,
    name: d.name ?? existing.name,
    category: (d.category ?? existing.category) as "FEE_REMINDER" | "GENERAL" | "EXAM" | "ATTENDANCE" | "HOLIDAY" | "OTHER",
    locale: (d.locale ?? existing.locale) as "en" | "gu" | "hi",
    body: d.body ?? existing.body,
    isActive: d.isActive !== undefined ? d.isActive : existing.is_active,
    actorUserId: auth.user.id,
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: res.error, invalidPlaceholders: "invalidPlaceholders" in res ? res.invalidPlaceholders : [] },
      { status: res.error === "migrationPending" ? 503 : 400 }
    );
  }
  return NextResponse.json({ ok: true, id: res.id });
}
