import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { isParentLinkedToStudent } from "@/lib/db/stage3";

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

  // Build crisp A4 PDF using pdf-lib
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 points
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const indigo = rgb(0.043, 0.106, 0.357); // #0B1B5B
  const gold = rgb(0.957, 0.706, 0); // #F4B400
  const slate = rgb(0.392, 0.455, 0.545); // #64748B
  const ink = rgb(0.059, 0.09, 0.165); // #0F172A
  const border = rgb(0.886, 0.91, 0.941); // #E2E8F0
  const softGoldBg = rgb(1, 0.984, 0.922); // #FFFBEB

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

  page.drawText("Shree Vidhya Coaching Classes (SVC)", {
    x: 64,
    y: height - 80,
    size: 18,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("Learn  |  Grow  |  Excel", {
    x: 64,
    y: height - 100,
    size: 10,
    font: fontBold,
    color: gold,
  });
  page.drawText('"Knowledge is the best wealth which cannot be stolen by anyone."', {
    x: 64,
    y: height - 122,
    size: 9.5,
    font: fontItalic,
    color: rgb(0.88, 0.91, 1),
  });

  // Receipt title + Receipt No.
  let y = height - 190;
  page.drawText("OFFICIAL FEE PAYMENT RECEIPT", {
    x: 64,
    y,
    size: 14,
    font: fontBold,
    color: indigo,
  });
  page.drawText(`Receipt No.: ${receiptNo}`, {
    x: width - 260,
    y,
    size: 11,
    font: fontBold,
    color: ink,
  });

  y -= 18;
  page.drawLine({
    start: { x: 64, y },
    end: { x: width - 64, y },
    thickness: 1,
    color: border,
  });

  // Key-value helper
  const drawField = (label: string, value: string, xPos: number, yPos: number) => {
    page.drawText(label.toUpperCase(), {
      x: xPos,
      y: yPos,
      size: 8,
      font: fontBold,
      color: slate,
    });
    page.drawText(value.slice(0, 48), {
      x: xPos,
      y: yPos - 16,
      size: 11.5,
      font: fontBold,
      color: ink,
    });
  };

  y -= 34;
  drawField("Student Name", row.student_name, 64, y);
  drawField("Student ID", row.student_code, 315, y);

  y -= 48;
  drawField("Standard", standardText + (row.batch_name ? ` (${row.batch_name})` : ""), 64, y);
  drawField("Date", paymentDate, 315, y);

  y -= 48;
  drawField("Payment Mode", row.payment_method, 64, y);
  drawField("Reference No.", row.reference_no || "-", 315, y);

  y -= 48;
  drawField("Academic Year", row.academic_year, 64, y);
  if (planText) {
    drawField("Payment Plan", planText, 315, y);
  } else {
    drawField("Status", row.status, 315, y);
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
  page.drawText("RECEIVED AMOUNT", {
    x: 84,
    y: y + 46,
    size: 9,
    font: fontBold,
    color: slate,
  });
  page.drawText(amountText, {
    x: 84,
    y: y + 18,
    size: 22,
    font: fontBold,
    color: indigo,
  });
  page.drawText(`Status: ${row.status}`, {
    x: width - 210,
    y: y + 28,
    size: 11,
    font: fontBold,
    color: row.status === "CONFIRMED" ? rgb(0.02, 0.47, 0.34) : rgb(0.71, 0.33, 0.04),
  });

  // Description
  y -= 36;
  page.drawText(`Description: ${row.description || "Tuition Fee Payment"}`.slice(0, 95), {
    x: 64,
    y,
    size: 10,
    font: fontRegular,
    color: ink,
  });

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
  page.drawText("Signature", {
    x: width - 178,
    y: sigY - 28,
    size: 9.5,
    font: fontBold,
    color: indigo,
  });
  page.drawText("Authorized Signatory - SVC", {
    x: width - 224,
    y: sigY - 42,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  page.drawText(`Generated on ${new Date().toISOString().slice(0, 10)} | Computer-verified receipt`, {
    x: 64,
    y: 58,
    size: 8,
    font: fontRegular,
    color: slate,
  });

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
