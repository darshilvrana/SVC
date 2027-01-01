import { NextResponse } from "next/server";
import { PDFDocument, rgb } from "pdf-lib";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { drawShapedText, truncatePdfText, wrapShapedText } from "@/lib/pdf-fonts";

function formatInrPlain(amount: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `Rs. ${formatted}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { paymentId } = await context.params;
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      amount: string;
      payment_method: string;
      reference_no: string | null;
      description: string;
      paid_at: Date | string;
      status: string;
      payment_plan_type: "INSTALLMENT" | "FULL_PAYMENT" | null;
      installment_number: number | null;
      receipt_number: string | null;
      student_user_id: string;
      student_name: string;
      student_code: string;
      course_name: string | null;
      batch_name: string | null;
      academic_year: string;
      academic_category: string | null;
      class_label: string | null;
    }[]
  >`
    SELECT fp.id, fp.amount::text, fp.payment_method, fp.reference_no, fp.description,
           fp.paid_at, fp.status, fp.payment_plan_type, fp.installment_number,
           pr.receipt_number,
           fa.student_user_id, u.full_name AS student_name,
           sp.student_code, c.name_en AS course_name, b.name AS batch_name,
           fa.academic_year,
           COALESCE(fa.academic_category, sp.academic_category) AS academic_category,
           COALESCE(fa.class_label, sp.class_label) AS class_label
    FROM fee_payments fp
    JOIN fee_accounts fa ON fa.id = fp.fee_account_id
    JOIN users u ON u.id = fa.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN payment_receipts pr ON pr.payment_id = fp.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE fp.id = ${paymentId}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) return NextResponse.json({ error: "notFound" }, { status: 404 });

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isOwnerStudent = auth.user.role === "STUDENT" && row.student_user_id === auth.user.id;
  const isLinkedParent =
    auth.user.role === "PARENT" &&
    (await isParentLinkedToStudent(auth.user.id, row.student_user_id, true));

  if (!isAdmin && !isOwnerStudent && !isLinkedParent) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const receiptNo = row.receipt_number || `SVC-PAY-${row.id.slice(0, 8).toUpperCase()}`;
  const standardText = row.class_label
    ? `${row.academic_category ? `${row.academic_category} - ` : ""}${row.class_label}`
    : row.course_name || "-";
  const paymentDate = toIsoStringSafe(row.paid_at).slice(0, 10);
  const amountText = formatInrPlain(toNumber(row.amount));
  const planText =
    row.payment_plan_type === "FULL_PAYMENT"
      ? "Full Payment (Discounted)"
      : row.payment_plan_type === "INSTALLMENT" && row.installment_number === 1
      ? "1st Installment"
      : row.payment_plan_type === "INSTALLMENT" && row.installment_number === 2
      ? "2nd Installment"
      : null;

  // Build crisp A4 PDF using pdf-lib + HarfBuzz WASM OpenType shaping
  // (accurate Gujarati & Devanagari/Hindi conjuncts, matras, reph, and ₹ symbol)
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 points
  const { width, height } = page.getSize();

  const indigo = rgb(0.043, 0.106, 0.357); // #0B1B5B
  const gold = rgb(0.957, 0.706, 0); // #F4B400
  const slate = rgb(0.392, 0.455, 0.545); // #64748B
  const ink = rgb(0.059, 0.09, 0.165); // #0F172A
  const border = rgb(0.886, 0.91, 0.941); // #E2E8F0
  const softGoldBg = rgb(1, 0.984, 0.922); // #FFFBEB

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    size: number,
    color: ReturnType<typeof rgb>,
    bold = false
  ) => drawShapedText(page, text, { x, y: yPos, size, color, bold });

  // Outer frame
  page.drawRectangle({
    x: 40,
    y: 40,
    width: width - 80,
    height: height - 80,
    borderColor: indigo,
    borderWidth: 1.5,
  });

  // Top Royal Indigo banner
  page.drawRectangle({
    x: 40,
    y: height - 140,
    width: width - 80,
    height: 100,
    color: indigo,
  });
  page.drawRectangle({
    x: 40,
    y: height - 144,
    width: width - 80,
    height: 4,
    color: gold,
  });

  await drawText("Shree Vidhya Coaching Classes (SVC)", 64, height - 80, 18, rgb(1, 1, 1), true);
  await drawText("Learn  |  Grow  |  Excel", 64, height - 100, 10, gold, true);
  await drawText(
    '"Knowledge is the best wealth which cannot be stolen by anyone."',
    64,
    height - 122,
    9.5,
    rgb(0.88, 0.91, 1),
    false
  );

  // Receipt title + Receipt No.
  let y = height - 190;
  await drawText("OFFICIAL FEE PAYMENT RECEIPT", 64, y, 14, indigo, true);
  await drawText(`Receipt No.: ${receiptNo}`, width - 260, y, 11, ink, true);

  y -= 18;
  page.drawLine({
    start: { x: 64, y },
    end: { x: width - 64, y },
    thickness: 1,
    color: border,
  });

  // Key-value helper (HarfBuzz shaping + width-aware wrapping to prevent clipping)
  const drawField = async (
    label: string,
    value: string,
    xPos: number,
    yPos: number,
    maxWidth = 225
  ): Promise<number> => {
    await drawText(label.toUpperCase(), xPos, yPos, 8, slate, true);
    const lines = (await wrapShapedText(truncatePdfText(value, 120), maxWidth, 11, true)).slice(0, 2);
    if (lines.length === 0) lines.push("-");
    for (let i = 0; i < lines.length; i++) {
      await drawText(lines[i]!, xPos, yPos - 16 - i * 14, 11, ink, true);
    }
    return lines.length;
  };

  y -= 34;
  const r1Left = await drawField("Student Name", row.student_name, 64, y);
  await drawField("Student ID", row.student_code, 315, y, 215);

  y -= r1Left > 1 ? 62 : 48;
  const r2Left = await drawField(
    "Standard",
    standardText + (row.batch_name ? ` (${row.batch_name})` : ""),
    64,
    y
  );
  await drawField("Date", paymentDate, 315, y, 215);

  y -= r2Left > 1 ? 62 : 48;
  await drawField("Payment Mode", row.payment_method, 64, y);
  await drawField("Reference No.", row.reference_no || "-", 315, y, 215);

  y -= 48;
  await drawField("Academic Year", row.academic_year, 64, y);
  if (planText) {
    await drawField("Payment Plan", planText, 315, y, 215);
  } else {
    await drawField("Status", row.status, 315, y, 215);
  }

  // Highlighted Received Amount box
  y -= 92;
  page.drawRectangle({
    x: 64,
    y,
    width: width - 128,
    height: 70,
    color: softGoldBg,
    borderColor: gold,
    borderWidth: 1.5,
  });
  await drawText("RECEIVED AMOUNT", 84, y + 46, 9, slate, true);
  await drawText(amountText, 84, y + 18, 22, indigo, true);
  await drawText(
    `Status: ${row.status}`,
    width - 210,
    y + 28,
    11,
    row.status === "CONFIRMED" ? rgb(0.02, 0.47, 0.34) : rgb(0.71, 0.33, 0.04),
    true
  );

  // Description (multi-line wrapped using HarfBuzz shaped widths)
  y -= 36;
  const descLines = (
    await wrapShapedText(
      `Description: ${row.description || "Tuition Fee Payment"}`,
      width - 128,
      10,
      false
    )
  ).slice(0, 3);
  for (let i = 0; i < descLines.length; i++) {
    await drawText(descLines[i]!, 64, y - i * 16, 10, ink, false);
  }

  // Dedicated Signature Box
  const sigY = 120;
  page.drawLine({
    start: { x: 64, y: sigY + 60 },
    end: { x: width - 64, y: sigY + 60 },
    thickness: 0.75,
    color: border,
  });

  page.drawRectangle({
    x: width - 250,
    y: sigY - 12,
    width: 186,
    height: 46,
    borderColor: border,
    borderWidth: 1,
    color: rgb(0.98, 0.985, 0.995),
  });
  await drawText("Signature", width - 178, sigY - 28, 9.5, indigo, true);
  await drawText("Authorized Signatory - SVC", width - 224, sigY - 42, 8.5, slate, false);

  await drawText(
    `Generated on ${new Date().toISOString().slice(0, 10)} | Computer-verified receipt`,
    64,
    58,
    8,
    slate,
    false
  );

  const pdfBytes = await pdfDoc.save();
  const safeFile = receiptNo.replace(/[^A-Za-z0-9_-]/g, "_");

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="SVC-Receipt-${safeFile}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
