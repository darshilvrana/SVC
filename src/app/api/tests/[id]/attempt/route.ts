import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiStudent } from "@/lib/auth/guards";
import { runInTransaction, toNumber } from "@/lib/db";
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

  // Case A: Starting a fresh attempt (transaction + lock prevents concurrent max_attempts bypass)
  if (!body.attemptId) {
    try {
      const startResult = await runInTransaction(async (tx) => {
        // Advisory lock scoped per (test, student) serializes concurrent start attempts
        const lockKey = crypto
          .createHash("sha256")
          .update(`svc-test-start:${testId}:${auth.user.id}`)
          .digest()
          .readInt32BE(0);
        await tx`SELECT pg_advisory_xact_lock(${lockKey})`;

        const testRows = await tx<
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
          FOR UPDATE OF ot
        `;
        const test = testRows[0];
        if (!test) throw new Error("FORBIDDEN");

        const now = Date.now();
        if (test.starts_at && new Date(test.starts_at).getTime() > now) {
          throw new Error("TEST_NOT_STARTED");
        }
        if (test.ends_at && new Date(test.ends_at).getTime() < now) {
          throw new Error("TEST_CLOSED");
        }

        const attempts = await tx<{ cnt: string }[]>`
          SELECT COUNT(*)::text AS cnt FROM test_attempts
          WHERE test_id = ${testId} AND student_user_id = ${auth.user.id}
        `;
        const used = Number.parseInt(attempts[0]?.cnt ?? "0", 10) || 0;
        if (used >= test.max_attempts) {
          throw new Error("MAX_ATTEMPTS_REACHED");
        }

        // Explicitly EXCLUDE correct_answer and explanation so students can never inspect them!
        const questions = await tx<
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

        await tx`
          INSERT INTO test_attempts (
            id, test_id, student_user_id, attempt_number, started_at, expires_at, status, max_score
          ) VALUES (
            ${attemptId}, ${testId}, ${auth.user.id}, ${used + 1},
            ${new Date(now).toISOString()}, ${expiresAt.toISOString()}, 'IN_PROGRESS', ${maxScore}
          )
        `;

        return {
          attemptId,
          expiresAt: expiresAt.toISOString(),
          questions: questions.map((q) => ({
            id: q.id,
            questionType: q.question_type,
            prompt: q.prompt,
            options: q.options_json,
            marks: toNumber(q.marks),
          })),
        };
      });

      return NextResponse.json(startResult, { status: 201 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "FORBIDDEN") return NextResponse.json({ error: "forbidden" }, { status: 403 });
      if (msg === "TEST_NOT_STARTED") return NextResponse.json({ error: "testNotStarted" }, { status: 400 });
      if (msg === "TEST_CLOSED") return NextResponse.json({ error: "testClosed" }, { status: 400 });
      if (msg === "MAX_ATTEMPTS_REACHED") return NextResponse.json({ error: "maxAttemptsReached" }, { status: 409 });
      return NextResponse.json({ error: "startFailed" }, { status: 500 });
    }
  }

  // Case B: Saving / finalizing answers (atomic FOR UPDATE lock + re-grade ALL saved answers)
  const parsed = submitTestAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  try {
    const out = await runInTransaction(async (tx) => {
      const attemptRows = await tx<
        { id: string; status: string; expires_at: Date | string; negative_marking: boolean; results_released: boolean }[]
      >`
        SELECT ta.id, ta.status, ta.expires_at, ot.negative_marking, ot.results_released
        FROM test_attempts ta
        JOIN online_tests ot ON ot.id = ta.test_id
        WHERE ta.id = ${d.attemptId}
          AND ta.test_id = ${testId}
          AND ta.student_user_id = ${auth.user.id}
        LIMIT 1
        FOR UPDATE OF ta
      `;
      const attempt = attemptRows[0];
      if (!attempt) throw new Error("NOT_FOUND");
      if (attempt.status !== "IN_PROGRESS") {
        throw new Error("ALREADY_SUBMITTED");
      }

      const expired = new Date(attempt.expires_at).getTime() <= Date.now();
      const shouldFinalize = d.finalize || expired;

      const qRows = await tx<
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

      // Upsert valid incoming answers ONLY (ignore client-forged scores/flags/unknown questionIds)
      for (const ans of d.answers) {
        if (!qMap.has(ans.questionId)) continue;
        await tx`
          INSERT INTO test_answers (id, attempt_id, question_id, answer_text, is_correct, marks_awarded)
          VALUES (${crypto.randomUUID()}, ${attempt.id}, ${ans.questionId}, ${ans.answerText ?? null}, NULL, NULL)
          ON CONFLICT (attempt_id, question_id) DO UPDATE SET
            answer_text = EXCLUDED.answer_text
        `;
      }

      let autoScore = 0;
      let hasManualQuestions = false;

      if (shouldFinalize) {
        // Re-load ALL saved answers for this attempt so earlier auto-saved answers are scored accurately
        const savedAnswers = await tx<{ question_id: string; answer_text: string | null }[]>`
          SELECT question_id, answer_text FROM test_answers WHERE attempt_id = ${attempt.id}
        `;
        const answerMap = new Map(savedAnswers.map((a) => [a.question_id, a.answer_text]));

        for (const q of qRows) {
          if (!OBJECTIVE_QUESTION_TYPES.has(q.question_type)) {
            hasManualQuestions = true;
            continue;
          }
          const submitted = answerMap.get(q.id) ?? null;
          if (!answerMap.has(q.id)) continue;

          const graded = gradeObjectiveAnswer({
            questionType: q.question_type,
            correctAnswer: q.correct_answer,
            submittedAnswer: submitted,
            marks: toNumber(q.marks),
            negativeMarks: toNumber(q.negative_marks),
            negativeMarkingEnabled: attempt.negative_marking,
          });
          if (graded.marksAwarded !== null) {
            autoScore += graded.marksAwarded;
          }

          await tx`
            UPDATE test_answers
            SET is_correct = ${graded.isCorrect},
                marks_awarded = ${graded.marksAwarded}
            WHERE attempt_id = ${attempt.id} AND question_id = ${q.id}
          `;
        }

        // Round to 2 decimals safely to avoid floating-point drift on negative marking
        autoScore = Math.round(autoScore * 100) / 100;

        const finalStatus = expired
          ? "AUTO_SUBMITTED"
          : hasManualQuestions
          ? "SUBMITTED"
          : "EVALUATED";

        const updated = await tx<{ id: string }[]>`
          UPDATE test_attempts
          SET status = ${finalStatus},
              submitted_at = NOW(),
              auto_score = ${autoScore},
              total_score = ${autoScore}
          WHERE id = ${attempt.id} AND status = 'IN_PROGRESS'
          RETURNING id
        `;
        if (updated.length === 0) {
          throw new Error("ALREADY_SUBMITTED");
        }
      }

      return {
        ok: true,
        finalized: shouldFinalize,
        expired,
        score: shouldFinalize && attempt.results_released ? autoScore : null,
      };
    });

    return NextResponse.json(out);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") return NextResponse.json({ error: "notFound" }, { status: 404 });
    if (msg === "ALREADY_SUBMITTED") {
      return NextResponse.json({ error: "attemptAlreadySubmitted" }, { status: 409 });
    }
    return NextResponse.json({ error: "submitFailed" }, { status: 500 });
  }
}
