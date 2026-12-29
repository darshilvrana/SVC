import crypto from "node:crypto";
import type { AcademicCategory } from "@/lib/fees/installment-fees";

export type AdmissionStatus = "PENDING" | "APPROVED" | "REJECTED" | "CONVERTED";

export interface AdmissionApplication {
  id: string;
  applicationNo: string;
  studentFullName: string;
  parentFullName: string;
  address: string;
  schoolName: string;
  schoolTime: string;
  courseId: string | null;
  academicCategory: AcademicCategory | null;
  classLabel: string | null;
  standardLabel: string;
  lastExamPercentage: number;
  parentOccupation: string;
  status: AdmissionStatus;
  reviewNotes: string | null;
  reviewedAt: string | null;
  convertedStudentUserId: string | null;
  convertedAt: string | null;
  createdAt: string;
}

/**
 * Maps an existing SVC course code to the GOPIPURA fee-catalog category + class_label
 * so admission submissions and conversions automatically link to official fees.
 */
export function mapCourseCodeToFeeCatalog(
  code?: string | null
): { academicCategory: AcademicCategory; classLabel: string } | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  if (/^STD-(1[0-2]|[1-9])$/.test(upper)) {
    return { academicCategory: "STANDARD", classLabel: upper.replace("STD-", "") };
  }
  if (upper === "SR-KG" || upper === "SRKG") {
    return { academicCategory: "STANDARD", classLabel: "Sr. KG" };
  }
  if (upper === "BCOM-FY") return { academicCategory: "COLLEGE", classLabel: "F.Y." };
  if (upper === "BCOM-SY") return { academicCategory: "COLLEGE", classLabel: "S.Y." };
  if (upper === "BCOM-TY") return { academicCategory: "COLLEGE", classLabel: "T.Y." };
  return null;
}

export function buildAdmissionFingerprint(input: {
  studentFullName: string;
  parentFullName: string;
  schoolName: string;
  courseId: string;
}): string {
  const normalized = [
    input.studentFullName.trim().toLowerCase().replace(/\s+/g, " "),
    input.parentFullName.trim().toLowerCase().replace(/\s+/g, " "),
    input.schoolName.trim().toLowerCase().replace(/\s+/g, " "),
    input.courseId.trim(),
  ].join("|");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export function generateApplicationNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SVC-ADM-${year}-${suffix}`;
}

export function hashClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return crypto.createHash("sha256").update(`svc-adm:${ip}`).digest("hex");
}
