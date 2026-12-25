import { NextResponse } from "next/server";
import { getSql, toIsoStringSafe } from "@/lib/db";

/**
 * Public-safe certificate verification endpoint.
 * Exposes ONLY non-private fields (no email, phone, fees, address, or student ID).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = (searchParams.get("code") ?? "").trim();
  if (!code || code.length < 8) {
    return NextResponse.json({ valid: false }, { status: 400 });
  }

  const sql = getSql();
  const rows = await sql<
    {
      certificate_number: string;
      certificate_type: string;
      title: string;
      status: string;
      issued_at: Date | string;
      student_name: string;
    }[]
  >`
    SELECT cert.certificate_number, cert.certificate_type, cert.title, cert.status,
           cert.issued_at, u.full_name AS student_name
    FROM certificates cert
    JOIN users u ON u.id = cert.student_user_id
    WHERE cert.verification_code = ${code}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) return NextResponse.json({ valid: false }, { status: 404 });

  return NextResponse.json({
    valid: row.status === "ISSUED",
    status: row.status,
    certificateNumber: row.certificate_number,
    certificateType: row.certificate_type,
    title: row.title,
    studentName: row.student_name,
    issuedAt: toIsoStringSafe(row.issued_at).slice(0, 10),
  });
}
