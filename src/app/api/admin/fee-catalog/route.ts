import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { listBranchFeeStructures } from "@/lib/db/installment-fees";
import {
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  isValidClassForCategory,
  type AcademicCategory,
} from "@/lib/fees/installment-fees";
import { fromPaise, toPaise } from "@/lib/finance";

const moneyField = z.coerce
  .number()
  .min(0)
  .max(10_000_000)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
    message: "maxTwoDecimals",
  });

const upsertFeeCatalogSchema = z.object({
  branch: z.string().trim().min(2).max(40).default(DEFAULT_BRANCH),
  academicYear: z.string().trim().min(4).max(20).default(DEFAULT_FEE_ACADEMIC_YEAR),
  academicCategory: z.enum(["STANDARD", "COLLEGE"]),
  classLabel: z.string().trim().min(1).max(24),
  firstInstallmentAmount: moneyField,
  secondInstallmentAmount: moneyField,
  fullPaymentAmount: moneyField,
  isActive: z.boolean().optional().default(true),
});

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const branch = (searchParams.get("branch") ?? DEFAULT_BRANCH).trim().toUpperCase();
  const academicYear = (searchParams.get("academicYear") ?? DEFAULT_FEE_ACADEMIC_YEAR).trim();
  const includeInactive = searchParams.get("includeInactive") === "true";

  const sql = getSql();
  try {
    const items = await listBranchFeeStructures(sql, {
      branch,
      academicYear,
      activeOnly: !includeInactive,
    });
    return NextResponse.json({ branch, academicYear, items });
  } catch (err) {
    const pgCode =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (pgCode === "42P01") {
      return NextResponse.json(
        { error: "feeCatalogMigrationPending", branch, academicYear, items: [] },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "loadFailed" }, { status: 500 });
  }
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

  const parsed = upsertFeeCatalogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const branch = d.branch.toUpperCase();
  const academicYear = d.academicYear;
  const academicCategory = d.academicCategory as AcademicCategory;
  const classLabel = d.classLabel;

  if (!isValidClassForCategory(academicCategory, classLabel)) {
    return NextResponse.json({ error: "invalidClassForCategory" }, { status: 400 });
  }

  const firstP = toPaise(d.firstInstallmentAmount);
  const secondP = toPaise(d.secondInstallmentAmount);
  const totalP = firstP + secondP;
  const fullP = toPaise(d.fullPaymentAmount);

  if (totalP <= 0) {
    return NextResponse.json({ error: "totalMustBePositive" }, { status: 400 });
  }
  if (fullP <= 0 || fullP > totalP) {
    return NextResponse.json({ error: "invalidFullPaymentAmount" }, { status: 400 });
  }

  const firstAmount = fromPaise(firstP);
  const secondAmount = fromPaise(secondP);
  const totalAmount = fromPaise(totalP);
  const fullAmount = fromPaise(fullP);

  let savedId = "";
  try {
    await runInTransaction(async (tx) => {
      const existingRows = await tx<
        {
          id: string;
          first_installment_amount: string;
          second_installment_amount: string;
          total_amount: string;
          full_payment_amount: string;
          is_active: boolean;
        }[]
      >`
        SELECT id, first_installment_amount::text, second_installment_amount::text,
               total_amount::text, full_payment_amount::text, is_active
        FROM branch_fee_structures
        WHERE UPPER(branch) = ${branch}
          AND academic_year = ${academicYear}
          AND academic_category = ${academicCategory}
          AND class_label = ${classLabel}
        LIMIT 1
        FOR UPDATE
      `;

      const existing = existingRows[0];
      if (existing) {
        savedId = existing.id;
        await tx`
          UPDATE branch_fee_structures
          SET first_installment_amount = ${firstAmount},
              second_installment_amount = ${secondAmount},
              total_amount = ${totalAmount},
              full_payment_amount = ${fullAmount},
              is_active = ${d.isActive},
              updated_at = NOW()
          WHERE id = ${existing.id}
        `;
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "FEE_CATALOG_UPDATED",
          entityType: "FEE_ACCOUNT",
          entityId: existing.id,
          previousValue: {
            branch,
            academicYear,
            academicCategory,
            classLabel,
            firstInstallmentAmount: toNumber(existing.first_installment_amount),
            secondInstallmentAmount: toNumber(existing.second_installment_amount),
            totalAmount: toNumber(existing.total_amount),
            fullPaymentAmount: toNumber(existing.full_payment_amount),
            isActive: existing.is_active,
          },
          newValue: {
            branch,
            academicYear,
            academicCategory,
            classLabel,
            firstInstallmentAmount: firstAmount,
            secondInstallmentAmount: secondAmount,
            totalAmount,
            fullPaymentAmount: fullAmount,
            isActive: d.isActive,
          },
        });
      } else {
        savedId = crypto.randomUUID();
        const sortOrder =
          academicCategory === "COLLEGE"
            ? 13 + ["F.Y.", "S.Y.", "T.Y."].indexOf(classLabel)
            : ["Sr. KG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"].indexOf(
                classLabel
              );

        await tx`
          INSERT INTO branch_fee_structures (
            id, branch, academic_year, academic_category, class_label, sort_order,
            first_installment_amount, second_installment_amount, total_amount, full_payment_amount, is_active
          ) VALUES (
            ${savedId}, ${branch}, ${academicYear}, ${academicCategory}, ${classLabel}, ${Math.max(0, sortOrder)},
            ${firstAmount}, ${secondAmount}, ${totalAmount}, ${fullAmount}, ${d.isActive}
          )
        `;
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "FEE_CATALOG_CREATED",
          entityType: "FEE_ACCOUNT",
          entityId: savedId,
          newValue: {
            branch,
            academicYear,
            academicCategory,
            classLabel,
            firstInstallmentAmount: firstAmount,
            secondInstallmentAmount: secondAmount,
            totalAmount,
            fullPaymentAmount: fullAmount,
            isActive: d.isActive,
          },
        });
      }
    });
  } catch (err) {
    const pgCode =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (pgCode === "42P01") {
      return NextResponse.json({ error: "feeCatalogMigrationPending" }, { status: 503 });
    }
    return NextResponse.json({ error: "saveFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: savedId });
}
