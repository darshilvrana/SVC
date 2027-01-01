import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(2, "usernameRequired").max(64, "usernameInvalid"),
  password: z.string().min(1, "passwordRequired").max(128, "passwordInvalid"),
  rememberMe: z.boolean().optional().default(false),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "currentPasswordRequired").max(128),
    newPassword: z.string().min(8, "newPasswordTooShort").max(128),
    confirmPassword: z.string().min(1, "confirmPasswordRequired").max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "passwordsDoNotMatch",
    path: ["confirmPassword"],
  });

export const localeSchema = z.enum(["en", "gu", "hi"]);

/* ---------- Public Admission Applications ---------- */
export const admissionApplicationSchema = z.object({
  studentFullName: z.string().trim().min(2, "studentNameRequired").max(120),
  parentFullName: z.string().trim().min(2, "parentNameRequired").max(120),
  address: z.string().trim().min(5, "addressRequired").max(400),
  schoolName: z.string().trim().min(2, "schoolNameRequired").max(160),
  schoolTime: z.string().trim().min(2, "schoolTimeRequired").max(80),
  courseId: z.string().trim().min(1, "standardRequired"),
  lastExamPercentage: z.coerce
    .number()
    .finite()
    .min(0, "invalidPercentage")
    .max(100, "invalidPercentage")
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
      message: "invalidPercentage",
    }),
  parentOccupation: z.string().trim().min(2, "parentOccupationRequired").max(120),
  // Honeypot anti-spam field — bots fill it, humans leave it blank
  website: z.string().max(0).optional().default(""),
});

export const updateAdmissionStatusSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  reviewNotes: z.string().trim().max(500).optional().or(z.literal("")),
});

/* ---------- Students ---------- */
export const createStudentSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    username: z.string().trim().min(3).max(64).optional().or(z.literal("")),
    studentCode: z.string().trim().min(3).max(40).optional().or(z.literal("")),
    password: z.string().min(8).max(128).optional().or(z.literal("")),
    phone: z.string().trim().max(24).optional().or(z.literal("")),
    email: z.string().trim().email().optional().or(z.literal("")),
    address: z.string().trim().max(300).optional().or(z.literal("")),
    guardianName: z.string().trim().max(120).optional().or(z.literal("")),
    guardianPhone: z.string().trim().max(24).optional().or(z.literal("")),
    schoolName: z.string().trim().max(160).optional().or(z.literal("")),
    schoolTime: z.string().trim().max(80).optional().or(z.literal("")),
    lastExamPercentage: z
      .union([
        z.literal(""),
        z.null(),
        z.coerce
        .number()
        .finite()
        .min(0, "invalidPercentage")
        .max(100, "invalidPercentage")
        .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
          message: "invalidPercentage",
        }),
      ])
      .optional(),
    parentOccupation: z.string().trim().max(120).optional().or(z.literal("")),
    admissionApplicationId: z.string().trim().max(80).optional().or(z.literal("")),
    categoryId: z.string().trim().optional().or(z.literal("")),
    courseId: z.string().trim().optional().or(z.literal("")),
    batchId: z.string().trim().optional().or(z.literal("")),
    branch: z.string().trim().max(40).optional().or(z.literal("")),
    academicCategory: z.enum(["STANDARD", "COLLEGE"]).optional().or(z.literal("")),
    classLabel: z.string().trim().max(24).optional().or(z.literal("")),
    academicYear: z.string().trim().min(4).max(20).default("2026-27"),
    joinedAt: z.string().trim().optional().or(z.literal("")),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
    totalFees: z.coerce.number().int().min(0).max(10_000_000).optional(),
  })
  .refine(
    (d) => {
      const hasCat = Boolean(d.academicCategory);
      const hasCls = Boolean(d.classLabel);
      return hasCat === hasCls;
    },
    {
      message: "categoryAndClassRequiredTogether",
      path: ["classLabel"],
    }
  );

export const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  guardianName: z.string().trim().max(120).optional().or(z.literal("")),
  guardianPhone: z.string().trim().max(24).optional().or(z.literal("")),
  schoolName: z.string().trim().max(160).optional().or(z.literal("")),
  schoolTime: z.string().trim().max(80).optional().or(z.literal("")),
  lastExamPercentage: z
    .union([
      z.literal(""),
      z.null(),
      z.coerce
        .number()
        .finite()
        .min(0, "invalidPercentage")
        .max(100, "invalidPercentage")
        .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
          message: "invalidPercentage",
        }),
    ])
    .optional(),
  parentOccupation: z.string().trim().max(120).optional().or(z.literal("")),
  categoryId: z.string().trim().nullable().optional(),
  courseId: z.string().trim().nullable().optional(),
  batchId: z.string().trim().nullable().optional(),
  academicYear: z.string().trim().min(4).max(20).optional(),
  joinedAt: z.string().trim().optional(),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
});

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128).optional().or(z.literal("")),
});

/* ---------- Fees ---------- */
export const setTotalFeesSchema = z.object({
  studentUserId: z.string().trim().min(1),
  academicYear: z.string().trim().min(4).max(20).default("2026-27"),
  totalFees: z.coerce.number().int().min(0).max(10_000_000),
  reason: z.string().trim().max(240).optional().or(z.literal("")),
});

export const createPaymentSchema = z
  .object({
    studentUserId: z.string().trim().min(1),
    academicYear: z.string().trim().min(4).max(20).default("2026-27"),
    amount: z.coerce
      .number()
      .positive()
      .max(10_000_000)
      .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
        message: "maxTwoDecimals",
      }),
    description: z.string().trim().min(2).max(240),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"]).default("CASH"),
    referenceNo: z.string().trim().max(80).optional().or(z.literal("")),
    status: z.enum(["PENDING", "CONFIRMED", "REJECTED", "REFUNDED", "VOIDED"]).default("CONFIRMED"),
    paidAt: z.string().trim().optional().or(z.literal("")),
    paymentPlanType: z.enum(["INSTALLMENT", "FULL_PAYMENT"]).optional(),
    installmentNumber: z.coerce.number().int().min(1).max(2).optional().nullable(),
  })
  .refine(
    (d) => {
      if (d.paymentPlanType === "INSTALLMENT") {
        return d.installmentNumber === 1 || d.installmentNumber === 2;
      }
      if (d.paymentPlanType === "FULL_PAYMENT") {
        return d.installmentNumber === undefined || d.installmentNumber === null;
      }
      return true;
    },
    {
      message: "installmentNumberMismatch",
      path: ["installmentNumber"],
    }
  );

export const updatePaymentSchema = z
  .object({
    amount: z.coerce
      .number()
      .positive()
      .max(10_000_000)
      .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
        message: "maxTwoDecimals",
      })
      .optional(),
    description: z.string().trim().min(2).max(240).optional(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"]).optional(),
    referenceNo: z.string().trim().max(80).optional().or(z.literal("")),
    status: z.enum(["PENDING", "CONFIRMED", "REJECTED", "REFUNDED", "VOIDED"]).optional(),
    paidAt: z.string().trim().optional(),
    paymentPlanType: z.enum(["INSTALLMENT", "FULL_PAYMENT"]).optional(),
    installmentNumber: z.coerce.number().int().min(1).max(2).optional().nullable(),
    editReason: z.string().trim().min(2).max(240),
  })
  .refine(
    (d) => {
      if (d.paymentPlanType === "INSTALLMENT") {
        return d.installmentNumber === 1 || d.installmentNumber === 2;
      }
      if (d.paymentPlanType === "FULL_PAYMENT") {
        return d.installmentNumber === undefined || d.installmentNumber === null;
      }
      return true;
    },
    {
      message: "installmentNumberMismatch",
      path: ["installmentNumber"],
    }
  );

/* ---------- Academic Catalog ---------- */
export const createCourseSchema = z.object({
  categoryId: z.string().trim().min(1),
  code: z.string().trim().min(2).max(32),
  nameEn: z.string().trim().min(2).max(120),
  nameGu: z.string().trim().max(120).optional().or(z.literal("")),
  nameHi: z.string().trim().max(120).optional().or(z.literal("")),
  descriptionEn: z.string().trim().max(300).optional().or(z.literal("")),
  levelLabel: z.string().trim().max(60).optional().or(z.literal("")),
});

export const updateCourseSchema = createCourseSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createSubjectSchema = z.object({
  courseId: z.string().trim().min(1),
  code: z.string().trim().min(2).max(24),
  nameEn: z.string().trim().min(2).max(120),
  nameGu: z.string().trim().max(120).optional().or(z.literal("")),
  nameHi: z.string().trim().max(120).optional().or(z.literal("")),
});

export const createBatchSchema = z.object({
  courseId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(80),
  academicYear: z.string().trim().min(4).max(20).default("2026-27"),
});

/* ---------- Timetable ---------- */
export const timetableEntrySchema = z
  .object({
    courseId: z.string().trim().min(1),
    batchId: z.string().trim().optional().or(z.literal("")),
    subjectId: z.string().trim().optional().or(z.literal("")),
    weekday: z.coerce.number().int().min(1).max(7),
    startTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional()
      .nullable()
      .or(z.literal("")),
    endTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional()
      .nullable()
      .or(z.literal("")),
    teacherName: z.string().trim().max(100).optional().or(z.literal("")),
    teacherUserId: z.string().trim().optional().nullable().or(z.literal("")),
    room: z.string().trim().max(60).optional().or(z.literal("")),
    sessionType: z
      .enum(["MORNING", "AFTERNOON", "EVENING", "WEEKEND", "EXAM", "GENERAL"])
      .optional()
      .default("GENERAL"),
    academicYear: z.string().trim().min(4).max(20).optional().default("2026-27"),
    displayLabelEn: z.string().trim().max(160).optional().or(z.literal("")),
    displayLabelGu: z.string().trim().max(160).optional().or(z.literal("")),
    displayLabelHi: z.string().trim().max(160).optional().or(z.literal("")),
    originalLabelGu: z.string().trim().max(200).optional().or(z.literal("")),
    printedTimeNote: z.string().trim().max(240).optional().or(z.literal("")),
    needsVerification: z.boolean().optional().default(false),
    verificationNote: z.string().trim().max(400).optional().or(z.literal("")),
    notes: z.string().trim().max(400).optional().or(z.literal("")),
    isPublished: z.boolean().optional().default(true),
    isActive: z.boolean().optional().default(true),
  })
  .refine(
    (d) => {
      const hasStart = Boolean(d.startTime);
      const hasEnd = Boolean(d.endTime);
      if (!hasStart && !hasEnd) return true;
      if (hasStart !== hasEnd) return false;
      return (d.endTime as string) > (d.startTime as string);
    },
    {
      message: "endTimeAfterStart",
      path: ["endTime"],
    }
  )
  .refine((d) => Boolean(d.subjectId) || Boolean(d.displayLabelEn) || Boolean(d.originalLabelGu), {
    message: "subjectOrLabelRequired",
    path: ["displayLabelEn"],
  });

/* ---------- Schedules ---------- */
export const scheduleSchema = z.object({
  titleEn: z.string().trim().min(2).max(160),
  titleGu: z.string().trim().max(160).optional().or(z.literal("")),
  titleHi: z.string().trim().max(160).optional().or(z.literal("")),
  eventType: z
    .enum(["EXAM", "TEST", "HOLIDAY", "SPECIAL_CLASS", "REVISION", "EVENT"])
    .default("EVENT"),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  descriptionEn: z.string().trim().max(500).optional().or(z.literal("")),
  targetScope: z.enum(["ALL", "CATEGORY", "COURSE", "BATCH"]).default("ALL"),
  targetId: z.string().trim().optional().or(z.literal("")),
  isPublished: z.boolean().optional().default(true),
  isPublic: z.boolean().optional().default(false),
});

/* ---------- Announcements ---------- */
export const announcementSchema = z.object({
  titleEn: z.string().trim().min(2).max(160),
  titleGu: z.string().trim().max(160).optional().or(z.literal("")),
  titleHi: z.string().trim().max(160).optional().or(z.literal("")),
  bodyEn: z.string().trim().min(2).max(2000),
  bodyGu: z.string().trim().max(2000).optional().or(z.literal("")),
  bodyHi: z.string().trim().max(2000).optional().or(z.literal("")),
  targetScope: z.enum(["ALL", "CATEGORY", "COURSE", "BATCH"]).default("ALL"),
  targetId: z.string().trim().optional().or(z.literal("")),
  isImportant: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  isPublic: z.boolean().optional().default(false),
  expiresAt: z.string().trim().optional().or(z.literal("")),
});

/* ---------- Attendance ---------- */
export const attendanceBatchSchema = z.object({
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionLabel: z.string().trim().min(1).max(40).default("DEFAULT"),
  courseId: z.string().trim().optional().or(z.literal("")),
  batchId: z.string().trim().optional().or(z.literal("")),
  records: z
    .array(
      z.object({
        studentUserId: z.string().trim().min(1),
        status: z.enum(["PRESENT", "ABSENT"]),
        note: z.string().trim().max(200).optional().or(z.literal("")),
      })
    )
    .min(1),
});

/* ---------- Teachers (Phase 5A Stage 2) ---------- */
export const createTeacherSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(64).optional().or(z.literal("")),
  employeeCode: z.string().trim().min(3).max(40).optional().or(z.literal("")),
  password: z.string().min(8).max(128).optional().or(z.literal("")),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  specialization: z.string().trim().max(160).optional().or(z.literal("")),
  qualification: z.string().trim().max(160).optional().or(z.literal("")),
  joinedAt: z.string().trim().optional().or(z.literal("")),
  bio: z.string().trim().max(500).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const updateTeacherSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  specialization: z.string().trim().max(160).optional().or(z.literal("")),
  qualification: z.string().trim().max(160).optional().or(z.literal("")),
  joinedAt: z.string().trim().optional().or(z.literal("")),
  bio: z.string().trim().max(500).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
});

export const teacherAssignmentSchema = z.object({
  courseId: z.string().trim().min(1),
  subjectId: z.string().trim().optional().or(z.literal("")),
  batchId: z.string().trim().optional().or(z.literal("")),
  academicYear: z.string().trim().min(4).max(20).default("2026-27"),
});

export const teacherAttendanceSchema = z.object({
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionLabel: z.string().trim().min(1).max(40).default("DEFAULT"),
  courseId: z.string().trim().min(1),
  batchId: z.string().trim().optional().or(z.literal("")),
  records: z
    .array(
      z.object({
        studentUserId: z.string().trim().min(1),
        status: z.enum(["PRESENT", "ABSENT"]),
        note: z.string().trim().max(200).optional().or(z.literal("")),
      })
    )
    .min(1),
});

/* ---------- Stage 3: Parents, Assignments, Leaves, Documents ---------- */
export const createParentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(64).optional().or(z.literal("")),
  password: z.string().min(8).max(128).optional().or(z.literal("")),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  relationLabel: z.string().trim().max(60).optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const updateParentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  relationLabel: z.string().trim().max(60).optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
});

export const linkParentStudentSchema = z.object({
  studentUserId: z.string().trim().min(1),
  relationship: z.enum(["FATHER", "MOTHER", "GUARDIAN", "OTHER"]).default("GUARDIAN"),
  isVerified: z.boolean().optional().default(true),
});

export const createAssignmentSchema = z
  .object({
    title: z.string().trim().min(2).max(180),
    description: z.string().trim().max(2000).optional().default(""),
    instructions: z.string().trim().max(3000).optional().or(z.literal("")),
    courseId: z.string().trim().min(1),
    subjectId: z.string().trim().optional().or(z.literal("")),
    batchId: z.string().trim().optional().or(z.literal("")),
    issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
    attachmentDocumentId: z.string().trim().optional().or(z.literal("")),
  })
  .refine((d) => d.dueDate >= d.issueDate, {
    message: "dueDateAfterIssueDate",
    path: ["dueDate"],
  });

export const updateAssignmentSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(2000).optional(),
  instructions: z.string().trim().max(3000).optional().or(z.literal("")),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

export const submitAssignmentSchema = z.object({
  answerText: z.string().trim().max(5000).optional().or(z.literal("")),
  attachmentDocumentId: z.string().trim().optional().or(z.literal("")),
});

export const reviewSubmissionSchema = z.object({
  feedback: z.string().trim().max(2000).optional().or(z.literal("")),
  score: z.string().trim().max(40).optional().or(z.literal("")),
});

export const createLeaveRequestSchema = z
  .object({
    studentUserId: z.string().trim().optional().or(z.literal("")),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().trim().min(3).max(1000),
    supportingDocumentId: z.string().trim().optional().or(z.literal("")),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "endDateAfterStartDate",
    path: ["endDate"],
  });

export const reviewLeaveRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "CANCELLED"]),
  reviewComment: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
