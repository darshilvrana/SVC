/**
 * Pure, server-authoritative assessment calculation helpers.
 * Handles absent/exempt/missing marks explicitly without silently coercing to zero.
 */

export interface SubjectMarkInput {
  maxMarks: number;
  passingMarks: number;
  marksObtained: number | null;
  isAbsent: boolean;
  isExempt: boolean;
}

export interface ComputedResultSummary {
  totalObtained: number;
  totalMax: number;
  percentage: number | null;
  grade: string;
  passed: boolean;
  hasMissingMarks: boolean;
  absentCount: number;
  exemptCount: number;
}

export function calculateGrade(percentage: number | null, passed: boolean): string {
  if (percentage === null) return "—";
  if (!passed) return "F";
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B+";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C";
  if (percentage >= 35) return "D";
  return "F";
}

export function computeStudentExamResult(subjects: SubjectMarkInput[]): ComputedResultSummary {
  let totalObtained = 0;
  let totalMax = 0;
  let passed = true;
  let hasMissingMarks = false;
  let absentCount = 0;
  let exemptCount = 0;

  for (const s of subjects) {
    if (s.isExempt) {
      exemptCount += 1;
      continue;
    }
    totalMax += s.maxMarks;
    if (s.isAbsent) {
      absentCount += 1;
      passed = false;
      continue;
    }
    if (s.marksObtained === null || Number.isNaN(s.marksObtained)) {
      hasMissingMarks = true;
      passed = false;
      continue;
    }
    totalObtained += s.marksObtained;
    if (s.marksObtained < s.passingMarks) {
      passed = false;
    }
  }

  const percentage =
    totalMax > 0 && !hasMissingMarks
      ? Math.round((totalObtained / totalMax) * 10000) / 100
      : null;

  return {
    totalObtained: Math.round(totalObtained * 100) / 100,
    totalMax: Math.round(totalMax * 100) / 100,
    percentage,
    grade: hasMissingMarks ? "INC" : calculateGrade(percentage, passed),
    passed: !hasMissingMarks && totalMax > 0 && passed,
    hasMissingMarks,
    absentCount,
    exemptCount,
  };
}

/**
 * Competition ranking (1, 1, 3) with explicit tie handling.
 */
export function assignRanks<T extends { totalObtained: number; passed: boolean }>(
  rows: T[]
): (T & { rank: number | null })[] {
  const sorted = [...rows].sort((a, b) => {
    if (a.passed !== b.passed) return a.passed ? -1 : 1;
    return b.totalObtained - a.totalObtained;
  });

  let lastScore: number | null = null;
  let lastRank = 0;
  return sorted.map((row, idx) => {
    if (!row.passed) return { ...row, rank: null };
    if (lastScore === null || row.totalObtained !== lastScore) {
      lastRank = idx + 1;
      lastScore = row.totalObtained;
    }
    return { ...row, rank: lastRank };
  });
}

export const OBJECTIVE_QUESTION_TYPES = new Set([
  "MCQ",
  "TRUE_FALSE",
  "FILL_BLANK",
]);

export function gradeObjectiveAnswer(params: {
  questionType: string;
  correctAnswer: string | null;
  submittedAnswer: string | null;
  marks: number;
  negativeMarks: number;
  negativeMarkingEnabled: boolean;
}): { isCorrect: boolean | null; marksAwarded: number | null } {
  if (!OBJECTIVE_QUESTION_TYPES.has(params.questionType)) {
    // Descriptive / short-answer require manual teacher grading
    return { isCorrect: null, marksAwarded: null };
  }
  const submitted = (params.submittedAnswer ?? "").trim().toLowerCase();
  if (!submitted) {
    return { isCorrect: false, marksAwarded: 0 };
  }
  const expected = (params.correctAnswer ?? "").trim().toLowerCase();
  if (!expected) {
    return { isCorrect: null, marksAwarded: null };
  }
  if (submitted === expected) {
    return { isCorrect: true, marksAwarded: params.marks };
  }
  return {
    isCorrect: false,
    marksAwarded: params.negativeMarkingEnabled ? -Math.abs(params.negativeMarks) : 0,
  };
}
