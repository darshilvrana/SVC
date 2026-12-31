import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, generateStudentCode, generateTempPassword } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { findActiveBranchFeeStructure } from "@/lib/db/installment-fees";
import {
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  type AcademicCategory,
} from "@/lib/fees/installment-fees";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: { academicYear?: string; batchId?: string; branch?: string } = {};
  try {
    body = (await request.json().catch(() => ({}))) as {
      academicYear?: string;
      batchId?: string;
      branch?: string;
    };
  } catch {
    // Allow empty body
  }

  const academicYear = (body.academicYear?.trim() || DEFAULT_FEE_ACADEMIC_YEAR);
  const branch = (body.branch?.trim() || DEFAULT_BRANCH).toUpperCase();
  const batchId = body.batchId?.trim() || null;

  const studentCode = (await generateStudentCode(academicYear)).toUpperCase();
  const username = studentCode.toLowerCase();
  const tempPassword = generateTempPassword(10);
  const userId = crypto.randomUUID();

  try {
    let assignedFeeSnapshot: {
      branch: string;
      academicCategory: AcademicCategory;
      classLabel: string;
      totalAmount: number;
      fullPaymentAmount: number;
    } | null = null;
    let studentName = "";

    await runInTransaction(async (tx) => {
      // Lock application row FOR UPDATE to prevent double conversion races
      const appRows = await tx<
        {
          id: string;
          application_no: string;
          student_full_name: string;
          parent_full_name: string;
          address: string;
          school_name: string;
          school_time: string;
          course_id: string | null;
          academic_category: AcademicCategory | null;
          class_label: string | null;
          last_exam_percentage: string;
          parent_occupation: string;
          status: string;
          converted_student_user_id: string | null;
        }[]
      >`
        SELECT
          id, application_no, student_full_name, parent_full_name, address,
          school_name, school_time, course_id, academic_category, class_label,
          last_exam_percentage::text, parent_occupation, status, converted_student_user_id
        FROM admission_applications
        WHERE id = ${id}
        FOR UPDATE
      `;
      const app = appRows[0];
      if (!app) throw new Error("NOT_FOUND");
      if (app.converted_student_user_id || app.status === "CONVERTED") {
        throw new Error("ALREADY_CONVERTED");
      }
      if (app.status !== "APPROVED") {
        throw new Error("MUST_APPROVE_FIRST");
      }

      studentName = app.student_full_name;

      let categoryId: string | null = null;
      if (app.course_id) {
        const cRows = await tx<{ category_id: string; category_slug: string }[]>`
          SELECT c.category_id, ec.slug AS category_slug
          FROM courses c
          JOIN education_categories ec ON ec.id = c.category_id
          WHERE c.id = ${app.course_id}
          LIMIT 1
        `;
        const courseCat = cRows[0];
        if (courseCat && (courseCat.category_id === "cat-diploma" || courseCat.category_slug.toLowerCase() === "diploma")) {
          throw new Error("DIPLOMA_DISCONTINUED");
        }
        categoryId = courseCat?.category_id ?? null;
      }

      // Automatic official GOPIPURA fee assignment (reusing existing catalog lookup)
      let feeCatalog = null;
      if (app.academic_category && app.class_label) {
        feeCatalog = await findActiveBranchFeeStructure(tx, {
          branch,
          academicYear,
          academicCategory: app.academic_category,
          classLabel: app.class_label,
        });
        if (feeCatalog) {
          assignedFeeSnapshot = {
            branch: feeCatalog.branch,
            academicCategory: feeCatalog.academicCategory,
            classLabel: feeCatalog.classLabel,
            totalAmount: feeCatalog.totalAmount,
            fullPaymentAmount: feeCatalog.fullPaymentAmount,
          };
        }
      }

      const passwordHash = hashPassword(tempPassword);
      await tx`
        INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale)
        VALUES (${userId}, ${username}, ${passwordHash}, ${app.student_full_name}, 'STUDENT', 'ACTIVE', 'en')
      `;

      await tx`
        INSERT INTO student_profiles (
          user_id, student_code, category_id, course_id, batch_id,
          branch, academic_category, class_label, academic_year,
          joined_at, address, guardian_name,
          school_name, school_time, last_exam_percentage, parent_occupation,
          admission_application_id
        ) VALUES (
          ${userId}, ${studentCode}, ${categoryId}, ${app.course_id}, ${batchId},
          ${feeCatalog ? feeCatalog.branch : app.academic_category ? branch : null},
          ${app.academic_category}, ${app.class_label}, ${academicYear},
          NOW(), ${app.address}, ${app.parent_full_name},
          ${app.school_name}, ${app.school_time}, ${Number(app.last_exam_percentage)}, ${app.parent_occupation},
          ${app.id}
        )
      `;

      if (feeCatalog) {
        const feeAccountId = crypto.randomUUID();
        await tx`
          INSERT INTO fee_accounts (
            id, student_user_id, academic_year, total_fees,
            branch, academic_category, class_label, fee_plan_mode,
            first_installment_amount, second_installment_amount,
            installment_total_amount, full_payment_discount_amount,
            fee_catalog_id, fee_snapshot_locked
          ) VALUES (
            ${feeAccountId}, ${userId}, ${academicYear}, ${feeCatalog.totalAmount},
            ${feeCatalog.branch}, ${feeCatalog.academicCategory}, ${feeCatalog.classLabel}, NULL,
            ${feeCatalog.firstInstallmentAmount}, ${feeCatalog.secondInstallmentAmount},
            ${feeCatalog.totalAmount}, ${feeCatalog.fullPaymentAmount},
            ${feeCatalog.id}, TRUE
          )
        `;

        await tx`
          INSERT INTO fee_assignment_snapshots (
            id, fee_account_id, student_user_id, fee_structure_id, duration_months,
            assigned_amount, academic_year, source, notes, assigned_by
          ) VALUES (
            ${crypto.randomUUID()}, ${feeAccountId}, ${userId}, NULL, NULL,
            ${feeCatalog.totalAmount}, ${academicYear}, 'STRUCTURE_AUTO',
            ${`Converted from ${app.application_no} | ${feeCatalog.branch} ${feeCatalog.academicYear} ${feeCatalog.academicCategory} ${feeCatalog.classLabel}`},
            ${auth.user.id}
          )
        `;
      }

      await tx`
        UPDATE admission_applications
        SET
          status = 'CONVERTED',
          converted_student_user_id = ${userId},
          converted_at = NOW(),
          updated_at = NOW()
        WHERE id = ${app.id}
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "ADMISSION_CONVERTED_TO_STUDENT",
        entityType: "ADMISSION",
        entityId: app.id,
        newValue: {
          applicationNo: app.application_no,
          studentUserId: userId,
          studentCode,
          assignedFeeSnapshot,
        },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        student: { id: userId, studentCode, username, fullName: studentName },
        credentials: { studentCode, username, temporaryPassword: tempPassword },
        assignedFee: assignedFeeSnapshot,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return NextResponse.json({ error: "notFound" }, { status: 404 });
      if (err.message === "ALREADY_CONVERTED") {
        return NextResponse.json({ error: "alreadyConverted" }, { status: 409 });
      }
      if (err.message === "MUST_APPROVE_FIRST") {
        return NextResponse.json({ error: "mustApproveFirst" }, { status: 400 });
      }
      if (err.message === "DIPLOMA_DISCONTINUED") {
        return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
      }
    }
    return NextResponse.json({ error: "convertFailed" }, { status: 500 });
  }
}
