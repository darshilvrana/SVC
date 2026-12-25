import { z } from "zod";

export const createChapterSchema = z.object({
  courseId: z.string().trim().min(1),
  subjectId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const updateChapterProgressSchema = z.object({
  chapterId: z.string().trim().min(1),
  batchId: z.string().trim().optional().or(z.literal("")),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createExamSchema = z.object({
  name: z.string().trim().min(2).max(160),
  examType: z
    .enum(["UNIT_TEST", "WEEKLY_TEST", "MONTHLY_TEST", "MIDTERM", "FINAL", "CUSTOM"])
    .default("UNIT_TEST"),
  academicYear: z.string().trim().min(4).max(20).default("2026-27"),
  courseId: z.string().trim().min(1),
  batchId: z.string().trim().optional().or(z.literal("")),
  totalMarks: z.coerce.number().positive().max(10000),
  passingMarks: z.coerce.number().min(0).max(10000),
  durationMinutes: z.coerce.number().int().positive().max(600).optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  instructions: z.string().trim().max(2000).optional().or(z.literal("")),
  publishRankings: z.boolean().optional().default(false),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "ARCHIVED", "CANCELLED"]).default("DRAFT"),
  subjects: z
    .array(
      z.object({
        subjectId: z.string().trim().min(1),
        maxMarks: z.coerce.number().positive().max(1000),
        passingMarks: z.coerce.number().min(0).max(1000),
        examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
      })
    )
    .optional()
    .default([]),
});

export const saveMarksSchema = z.object({
  examSubjectId: z.string().trim().min(1),
  status: z.enum(["DRAFT", "SUBMITTED", "PUBLISHED"]).default("DRAFT"),
  reason: z.string().trim().max(240).optional().or(z.literal("")),
  entries: z
    .array(
      z.object({
        studentUserId: z.string().trim().min(1),
        marksObtained: z.coerce.number().min(0).max(10000).nullable().optional(),
        isAbsent: z.boolean().optional().default(false),
        isExempt: z.boolean().optional().default(false),
        remarks: z.string().trim().max(240).optional().or(z.literal("")),
      })
    )
    .min(1),
});

export const createQuestionSchema = z.object({
  courseId: z.string().trim().min(1),
  subjectId: z.string().trim().min(1),
  chapterId: z.string().trim().optional().or(z.literal("")),
  questionType: z.enum(["MCQ", "TRUE_FALSE", "SHORT_ANSWER", "DESCRIPTIVE", "FILL_BLANK"]),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  prompt: z.string().trim().min(3).max(2000),
  options: z.array(z.string().trim().min(1).max(300)).max(8).optional(),
  correctAnswer: z.string().trim().max(500).optional().or(z.literal("")),
  explanation: z.string().trim().max(1500).optional().or(z.literal("")),
  marks: z.coerce.number().positive().max(100).default(1),
  negativeMarks: z.coerce.number().min(0).max(50).default(0),
  tags: z.string().trim().max(240).optional().or(z.literal("")),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("ACTIVE"),
});

export const createTestSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1500).optional().or(z.literal("")),
  instructions: z.string().trim().max(2000).optional().or(z.literal("")),
  courseId: z.string().trim().min(1),
  subjectId: z.string().trim().optional().or(z.literal("")),
  batchId: z.string().trim().optional().or(z.literal("")),
  durationMinutes: z.coerce.number().int().min(1).max(300),
  startsAt: z.string().optional().or(z.literal("")),
  endsAt: z.string().optional().or(z.literal("")),
  maxAttempts: z.coerce.number().int().min(1).max(10).default(1),
  negativeMarking: z.boolean().optional().default(false),
  resultsReleased: z.boolean().optional().default(false),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "PAUSED", "CLOSED"]).default("PUBLISHED"),
  questionIds: z.array(z.string().trim().min(1)).min(1),
});

export const submitTestAnswersSchema = z.object({
  attemptId: z.string().trim().min(1),
  answers: z.array(
    z.object({
      questionId: z.string().trim().min(1),
      answerText: z.string().max(4000).nullable().optional(),
    })
  ),
  finalize: z.boolean().optional().default(false),
});
