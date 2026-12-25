import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiStudent } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { gradeObjectiveAnswer, OBJECTIVE_QUESTION_TYPES } from "@/lib/assessments";
import { submitTestAnswersSchema } from "@/lib/validation-5b";

/**
 * Start a new test attempt (POST without attemptId) — NEVER returns correct_answer or explanation!
 * Save/submit answers (POST with attemptId) — server-authoritative timer & objective auto-grading.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiStudent();
  if (auth.error) return auth.error;

  const { id: testId } = await context.params;
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const sql = getSql();

  // Case A: Starting a fresh attempt
  if (!body.attemptId) {
    const testRows = await sql<
      {
        id: string;
        duration_minutes: number;
        max_attempts: number;
        status: string;
        starts_at: Date | string | null;
        ends_at: Date | string | null;
      }[]
    >`
      SELECT ot.id, ot.duration_minutes, ot.max_attempts, ot.status, ot.starts_at, ot.ends_at
      FROM online_tests ot
      JOIN student_profiles sp ON sp.user_id = ${auth.user.id}
      WHERE ot.id = ${testId}
        AND ot.status = 'PUBLISHED'
        AND ot.course_id = sp.course_id
        AND (ot.batch_id IS NULL OR ot.batch_id = sp.batch_id)
      LIMIT 1
    `;
    const test = testRows[0];
    if (!test) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const now = Date.now();
    if (test.starts_at && new Date(test.starts_at).getTime() > now) {
      return NextResponse.json({ error: "testNotStarted" }, { status: 400 });
    }
    if (test.ends_at && new Date(test.ends_at).getTime() < now) {
      return NextResponse.json({ error: "testClosed" }, { status: 400 });
    }

    const attempts = await sql<{ cnt: string }[]>`
      SELECT COUNT(*)::text AS cnt FROM test_attempts
      WHERE test_id = ${testId} AND student_user_id = ${auth.user.id}
    `;
    const used = Number.parseInt(attempts[0]?.cnt ?? "0", 10) || 0;
    if (used >= test.max_attempts) {
      return NextResponse.json({ error: "maxAttemptsReached" }, { status: 409 });
    }

    // Explicitly EXCLUDE correct_answer and explanation so students can never inspect them!
    const questions = await sql<
      {
        id: string;
        question_type: string;
        prompt: string;
        options_json: unknown;
        marks: string;
      }[]
    >`
      SELECT q.id, q.question_type, q.prompt, q.options_json,
             COALESCE(otq.marks_override, q.marks)::text AS marks
      FROM online_test_questions otq
      JOIN questions q ON q.id = otq.question_id
      WHERE otq.test_id = ${testId}
      ORDER BY otq.sort_order ASC
    `;

    const maxScore = questions.reduce((sum, q) => sum + toNumber(q.marks), 0);
    const attemptId = crypto.randomUUID();
    const expiresAt = new Date(now + test.duration_minutes * 60_000);

    await sql`
      INSERT INTO test_attempts (
        id, test_id, student_user_id, attempt_number, started_at, expires_at, status, max_score
      ) VALUES (
        ${attemptId}, ${testId}, ${auth.user.id}, ${used + 1},
        ${new Date(now).toISOString()}, ${expiresAt.toISOString()}, 'IN_PROGRESS', ${maxScore}
      )
    `;

    return NextResponse.json(
      {
        attemptId,
        expiresAt: expiresAt.toISOString(),
        questions: questions.map((q) => ({
          id: q.id,
          questionType: q.question_type,
          prompt: q.prompt,
          options: q.options_json,
          marks: toNumber(q.marks),
        })),
      },
      { status: 201 }
    );
  }

  // Case B: Saving / finalizing answers
  const parsed = submitTestAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const attemptRows = await sql<
    { id: string; status: string; expires_at: Date | string; negative_marking: boolean; results_released: boolean }[]
  >`
    SELECT ta.id, ta.status, ta.expires_at, ot.negative_marking, ot.results_released
    FROM test_attempts ta
    JOIN online_tests ot ON ot.id = ta.test_id
    WHERE ta.id = ${d.attemptId}
      AND ta.test_id = ${testId}
      AND ta.student_user_id = ${auth.user.id}
    LIMIT 1
  `;
  const attempt = attemptRows[0];
  if (!attempt) return NextResponse.json({ error: "notFound" }, { status: 404 });
  if (attempt.status !== "IN_PROGRESS") {
    return NextResponse.json({ error: "attemptAlreadySubmitted" }, { status: 409 });
  }

  const expired = new Date(attempt.expires_at).getTime() <= Date.now();
  const shouldFinalize = d.finalize || expired;

  const qRows = await sql<
    { id: string; question_type: string; correct_answer: string | null; marks: string; negative_marks: string }[]
  >`
    SELECT q.id, q.question_type, q.correct_answer,
           COALESCE(otq.marks_override, q.marks)::text AS marks,
           q.negative_marks::text
    FROM online_test_questions otq
    JOIN questions q ON q.id = otq.question_id
    WHERE otq.test_id = ${testId}
  `;
  const qMap = new Map(qRows.map((q) => [q.id, q]));

  let autoScore = 0;
  let hasManualQuestions = false;

  await runInTransaction(async (tx) => {
    for (const ans of d.answers) {
      const q = qMap.get(ans.questionId);
      if (!q) continue; // ignore invalid/forged question IDs

      const graded = shouldFinalize
        ? gradeObjectiveAnswer({
            questionType: q.question_type,
            correctAnswer: q.correct_answer,
            submittedAnswer: ans.answerText ?? null,
            marks: toNumber(q.marks),
            negativeMarks: toNumber(q.negative_marks),
            negativeMarkingEnabled: attempt.negative_marking,
          })
        : { isCorrect: null, marksAwarded: null };

      if (shouldFinalize) {
        if (!OBJECTIVE_QUESTION_TYPES.has(q.question_type)) hasManualQuestions = true;
        if (graded.marksAwarded !== null) autoScore += graded.marksAwarded;
      }

      await tx`
        INSERT INTO test_answers (id, attempt_id, question_id, answer_text, is_correct, marks_awarded)
        VALUES (${crypto.randomUUID()}, ${attempt.id}, ${ans.questionId}, ${ans.answerText ?? null}, ${graded.isCorrect}, ${graded.marksAwarded})
        ON CONFLICT (attempt_id, question_id) DO UPDATE SET
          answer_text = EXCLUDED.answer_text,
          is_correct = EXCLUDED.is_correct,
          marks_awarded = EXCLUDED.marks_awarded
      `;
    }

    if (shouldFinalize) {
      const finalStatus = expired
        ? "AUTO_SUBMITTED"
        : hasManualQuestions
        ? "SUBMITTED"
        : "EVALUATED";
      await tx`
        UPDATE test_attempts
        SET status = ${finalStatus},
            submitted_at = NOW(),
            auto_score = ${autoScore},
            total_score = ${autoScore}
        WHERE id = ${attempt.id}
      `;
    }
  });

  return NextResponse.json({
    ok: true,
    finalized: shouldFinalize,
    expired,
    score: shouldFinalize && attempt.results_released ? autoScore : null,
  });
}
