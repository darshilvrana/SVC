import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { prepareMonthlyFeeReminders } from "@/lib/db/sms";
import { smsFeeReminderRequestSchema } from "@/lib/sms/core";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = smsFeeReminderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const result = await prepareMonthlyFeeReminders({
    periodKey: d.periodKey,
    locale: d.locale,
    templateId: d.templateId,
    actorUserId: auth.user.id,
    dryRun: d.mode === "preview",
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error || "reminderFailed" },
      { status: result.error === "migrationPending" ? 503 : 400 }
    );
  }

  return NextResponse.json(result);
}
