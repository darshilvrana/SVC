import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toIsoStringSafe } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { createCertificateSchema } from "@/lib/validation-5c";

function generateCertificateIdentifiers(): {
  certificateNumber: string;
  verificationCode: string;
} {
  const y = new Date().getUTCFullYear();
  const numSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const verify = crypto.randomBytes(12).toString("base64url");
  return {
    certificateNumber: `SVC-CERT-${y}-${numSuffix}`,
    verificationCode: verify,
  };
}

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      certificate_number: string;
      verification_code: string;
      certificate_type: string;
      title: string;
      status: string;
      issued_at: Date | string;
      student_name: string;
      student_code: string;
    }[]
  >`
    SELECT cert.id, cert.certificate_number, cert.verification_code, cert.certificate_type,
           cert.title, cert.status, cert.issued_at, u.full_name AS student_name, sp.student_code
    FROM certificates cert
    JOIN users u ON u.id = cert.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    ORDER BY cert.issued_at DESC
  `;

  return NextResponse.json({
    items: rows.map((r) => ({ ...r, issued_at: toIsoStringSafe(r.issued_at) })),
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

  const parsed = createCertificateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "validationError" }, { status: 400 });

  const d = parsed.data;
  const { certificateNumber, verificationCode } = generateCertificateIdentifiers();
  const id = crypto.randomUUID();

  await runInTransaction(async (tx) => {
    const stu = await tx`SELECT id FROM users WHERE id = ${d.studentUserId} AND role = 'STUDENT' LIMIT 1`;
    if (stu.length === 0) throw new Error("STUDENT_NOT_FOUND");

    await tx`
      INSERT INTO certificates (
        id, certificate_number, verification_code, student_user_id,
        certificate_type, title, notes, status, issued_by
      ) VALUES (
        ${id}, ${certificateNumber}, ${verificationCode}, ${d.studentUserId},
        ${d.certificateType}, ${d.title}, ${d.notes || null}, 'ISSUED', ${auth.user.id}
      )
    `;

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "CERTIFICATE_ISSUED",
      entityType: "CERTIFICATE",
      entityId: id,
      newValue: { certificateNumber, studentUserId: d.studentUserId, title: d.title },
    });
  });

  return NextResponse.json({ ok: true, id, certificateNumber, verificationCode }, { status: 201 });
}
