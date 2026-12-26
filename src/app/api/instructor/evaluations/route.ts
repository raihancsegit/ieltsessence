import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { roundIeltsBand } from "@/lib/ielts-scoring";

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: prof } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!["instructor", "admin"].includes(prof?.role || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const evalId = String(body.id || "");
    const c1 = Number(body.c1 || 6.5);
    const c2 = Number(body.c2 || 6.5);
    const c3 = Number(body.c3 || 6.5);
    const c4 = Number(body.c4 || 6.5);
    const feedback = String(body.feedback || "").trim();

    if (!evalId) return NextResponse.json({ error: "Evaluation ID required" }, { status: 400 });

    const overallBand = roundIeltsBand((c1 + c2 + c3 + c4) / 4);
    const adminSb = createAdminClient();

    const { data: existing } = await adminSb
      .from("evaluations")
      .select("id, attempt_id, module")
      .eq("id", evalId)
      .single();

    if (!existing) return NextResponse.json({ error: "Evaluation not found" }, { status: 404 });

    const criterionScores =
      existing.module === "writing"
        ? { task_achievement: c1, coherence: c2, lexical: c3, grammar: c4 }
        : { fluency: c1, lexical: c2, grammar: c3, pronunciation: c4 };

    const { data: updated, error: updErr } = await adminSb
      .from("evaluations")
      .update({
        instructor_id: user.id,
        status: "completed",
        criterion_scores: criterionScores,
        overall_band: overallBand,
        feedback,
        evaluated_at: new Date().toISOString(),
      })
      .eq("id", evalId)
      .select("*")
      .single();

    if (updErr) throw updErr;

    // Update linked test_attempt band
    const { data: attempt } = await adminSb
      .from("test_attempts")
      .select("listening_band, reading_band, writing_band, speaking_band")
      .eq("id", existing.attempt_id)
      .single();

    if (attempt) {
      const nextAttempt: Record<string, unknown> = { status: "evaluated" };
      if (existing.module === "writing") nextAttempt.writing_band = overallBand;
      if (existing.module === "speaking") nextAttempt.speaking_band = overallBand;

      const l = attempt.listening_band;
      const r = attempt.reading_band;
      const w = existing.module === "writing" ? overallBand : attempt.writing_band;
      const s = existing.module === "speaking" ? overallBand : attempt.speaking_band;

      const nums = [l, r, w, s].filter((x): x is number => typeof x === "number");
      if (nums.length > 0) {
        nextAttempt.overall_band = roundIeltsBand(nums.reduce((a, b) => a + b, 0) / nums.length);
      }

      await adminSb.from("test_attempts").update(nextAttempt).eq("id", existing.attempt_id);
    }

    return NextResponse.json({ evaluation: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save evaluation" },
      { status: 500 }
    );
  }
}
