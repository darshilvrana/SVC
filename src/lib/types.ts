export type Locale = "en" | "gu" | "hi";

export type UserRole = "OWNER" | "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export type AccountStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";

export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "OTHER";

export type PaymentStatus = "PENDING" | "CONFIRMED" | "REJECTED" | "REFUNDED" | "VOIDED";

export type TargetScope = "ALL" | "CATEGORY" | "COURSE" | "BATCH";

export type ScheduleEventType =
  | "EXAM"
  | "TEST"
  | "HOLIDAY"
  | "SPECIAL_CLASS"
  | "REVISION"
  | "EVENT";

export interface LocalizedText {
  en: string;
  gu: string;
  hi: string;
}

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  preferredLocale: Locale;
  mustChangePassword?: boolean;
  studentCode: string | null;
  categoryId: string | null;
  courseId: string | null;
  batchId: string | null;
  categoryName: string | null;
  courseName: string | null;
  batchName: string | null;
  academicYear: string | null;
  phone: string | null;
  email: string | null;
  address?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  joinedAt: string | null;
  lastLoginAt?: string | null;
}

export interface FeeSummary {
  totalFees: number;
  paidFees: number;
  remainingFees: number;
  overpaidAmount: number;
  status:
    | "UNPAID"
    | "PARTIAL"
    | "PARTIALLY_PAID"
    | "FIRST_INSTALLMENT_PAID"
    | "SECOND_INSTALLMENT_PAID"
    | "PAID"
    | "OVERPAID"
    | "NOT_SET";
  progressPercent: number;
  branch?: string | null;
  academicCategory?: "STANDARD" | "COLLEGE" | null;
  classLabel?: string | null;
  feePlanMode?: "INSTALLMENT" | "FULL_PAYMENT" | null;
  firstInstallmentAmount?: number | null;
  secondInstallmentAmount?: number | null;
  installmentTotalAmount?: number | null;
  fullPaymentDiscountAmount?: number | null;
  installmentState?: import("@/lib/fees/installment-fees").InstallmentAccountState | null;
}

export interface FeePaymentItem {
  id: string;
  feeAccountId: string;
  studentUserId?: string;
  studentName?: string;
  studentCode?: string;
  amount: number;
  description: string;
  paymentMethod: PaymentMethod;
  referenceNo: string | null;
  status: PaymentStatus;
  paidAt: string;
  recordedByName: string | null;
  editReason: string | null;
  updatedAt: string;
  paymentPlanType?: "INSTALLMENT" | "FULL_PAYMENT" | null;
  installmentNumber?: 1 | 2 | null;
  reversedAmount?: number;
}

export interface EducationCategoryItem {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  icon: "school" | "commerce" | "layers";
  isSystem: boolean;
  isActive?: boolean;
  courses: {
    id: string;
    code: string;
    name: LocalizedText;
    description: LocalizedText;
    subjectsCount: number;
    levelLabel: string;
    isActive?: boolean;
  }[];
}
