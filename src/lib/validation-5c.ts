import { z } from "zod";

export const upsertFeeStructureSchema = z.object({
  courseId: z.string().trim().min(1),
  streamLabel: z.string().trim().max(80).optional().or(z.literal("")),
  durationMonths: z.coerce.number().int().refine((v) => v === 3 || v === 6 || v === 12, {
    message: "durationMustBe3_6_12",
  }),
  amount: z.coerce.number().positive().max(10_000_000),
  academicYear: z.string().trim().min(4).max(20).default("2026-27"),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
  isPublished: z.boolean().optional().default(true),
});

export const assignFeeFromStructureSchema = z.object({
  studentUserId: z.string().trim().min(1),
  durationMonths: z.coerce.number().int().refine((v) => v === 3 || v === 6 || v === 12),
  academicYear: z.string().trim().min(4).max(20).default("2026-27"),
  streamLabel: z.string().trim().max(80).optional().or(z.literal("")),
});

export const paymentReversalSchema = z.object({
  paymentId: z.string().trim().min(1),
  reversalAmount: z.coerce.number().positive().max(10_000_000),
  reason: z.string().trim().min(3).max(300),
});

export const createCertificateSchema = z.object({
  studentUserId: z.string().trim().min(1),
  certificateType: z.string().trim().min(2).max(80),
  title: z.string().trim().min(3).max(160),
  notes: z.string().trim().max(400).optional().or(z.literal("")),
});

export const markNotificationReadSchema = z.object({
  id: z.string().trim().optional(),
  markAll: z.boolean().optional().default(false),
});
