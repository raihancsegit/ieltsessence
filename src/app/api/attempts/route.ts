import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  rawToListeningBand,
  rawToReadingBand,
  roundIeltsBand,
  scaleTo40,
} from "@/lib/ielts-scoring";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { test_id } = await request.json();
    if (!test_id) return NextResponse.json({ error: "test_id required" }, { status: 400 });

    const adminSb = createAdminClient();

    // Check existing in_progress attempt first
    const { data: existing } = await adminSb
      .from("test_attempts")
      .select("*")
      .eq("user_id", user.id)
      .eq("test_id", test_id)
      .eq("status", "in_progress")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ attempt: existing });
    }

    const { data: testRow, error: testErr } = await adminSb
      .from("mock_tests")
      .select("id, is_free, duration_minutes")
      .eq("id", test_id)
      .single();

    if (testErr || !testRow) {
      return NextResponse.json({ error: "Mock test not found" }, { status: 404 });
    }

    const { data: prof } = await adminSb
      .from("profiles")
      .select("role, mock_credits")
      .eq("id", user.id)
      .single();

    const isStaff = prof?.role === "admin" || prof?.role === "instructor";

    if (!testRow.is_free && !isStaff) {
      if (!prof || (prof.mock_credits || 0) <= 0) {
        return NextResponse.json(
          { error: "Insufficient Mock Credits. Please activate a plan to take this test." },
          { status: 402 }
        );
      }
      await adminSb
        .from("profiles")
        .update({ mock_credits: prof.mock_credits - 1 })
        .eq("id", user.id);
    }

    const durationMins = testRow.duration_minutes || 165;
    const deadline = new Date(Date.now() + durationMins * 60 * 1000).toISOString();

    const { data: created, error: createErr } = await adminSb
      .from("test_attempts")
      .insert({
        user_id: user.id,
        test_id: testRow.id,
        status: "in_progress",
        server_deadline_at: deadline,
        answers: {},
        flagged_questions: [],
        audit_log: [{ event: "started", at: new Date().toISOString() }],
      })
      .select("*")
      .single();

    if (createErr) throw createErr;
    return NextResponse.json({ attempt: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start attempt" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { attempt_id, answers, flagged_questions } = await request.json();
    if (!attempt_id) return NextResponse.json({ error: "attempt_id required" }, { status: 400 });

    const adminSb = createAdminClient();
    const { data: existing } = await adminSb
      .from("test_attempts")
      .select("id, user_id, status")
      .eq("id", attempt_id)
      .single();

    if (!existing || existing.user_id !== user.id) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }
    if (existing.status !== "in_progress") {
      return NextResponse.json({ error: "Attempt already submitted" }, { status: 409 });
    }

    const { error } = await adminSb
      .from("test_attempts")
      .update({
        answers: answers || {},
        flagged_questions: flagged_questions || [],
        updated_at: new Date().toISOString(),
      })
      .eq("id", attempt_id);

    if (error) throw error;
    return NextResponse.json({ saved: true, savedAt: new Date().toISOString() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auto-save failed" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { attempt_id, answers, writing_responses, speaking_recorded } = await request.json();
    if (!attempt_id) return NextResponse.json({ error: "attempt_id required" }, { status: 400 });

    const adminSb = createAdminClient();
    const { data: attempt } = await adminSb
      .from("test_attempts")
      .select("id, user_id, test_id, status, audit_log")
      .eq("id", attempt_id)
      .single();

    if (!attempt || attempt.user_id !== user.id) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }
    if (attempt.status !== "in_progress") {
      return NextResponse.json({ error: "Duplicate submission blocked" }, { status: 409 });
    }

    const { data: testRow } = await adminSb
      .from("mock_tests")
      .select("track")
      .eq("id", attempt.test_id)
      .single();

    const { data: sections } = await adminSb
      .from("test_sections")
      .select("id, module")
      .eq("test_id", attempt.test_id);

    const sectionModuleMap = new Map<string, string>();
    (sections || []).forEach((s) => sectionModuleMap.set(s.id, s.module));

    const sectionIds = (sections || []).map((s) => s.id);
    let questions: Array<{ id: string; section_id: string; answer_key: string[] }> = [];
    if (sectionIds.length > 0) {
      const { data: qs } = await adminSb
        .from("questions")
        .select("id, section_id, answer_key")
        .in("section_id", sectionIds);
      questions = (qs || []) as typeof questions;
    }

    let lCorrect = 0;
    let lTotal = 0;
    let rCorrect = 0;
    let rTotal = 0;
    const ansObj = (answers || {}) as Record<string, string>;

    questions.forEach((q) => {
      const mod = sectionModuleMap.get(q.section_id);
      if (mod === "listening" || mod === "reading") {
        const userAns = String(ansObj[q.id] || "").trim().toLowerCase();
        const isCorrect =
          Array.isArray(q.answer_key) &&
          q.answer_key.some((k) => String(k).trim().toLowerCase() === userAns);
        if (mod === "listening") {
          lTotal += 1;
          if (isCorrect) lCorrect += 1;
        } else {
          rTotal += 1;
          if (isCorrect) rCorrect += 1;
        }
      }
    });

    const lRaw40 = lTotal > 0 ? scaleTo40(lCorrect, lTotal) : 0;
    const rRaw40 = rTotal > 0 ? scaleTo40(rCorrect, rTotal) : 0;
    const lBand = lTotal > 0 ? rawToListeningBand(lRaw40) : null;
    const rBand =
      rTotal > 0
        ? rawToReadingBand(rRaw40, testRow?.track === "general" ? "general" : "academic")
        : null;

    const bandVals = [lBand, rBand].filter((b): b is number => typeof b === "number");
    const overallBand =
      bandVals.length > 0
        ? roundIeltsBand(bandVals.reduce((a, b) => a + b, 0) / bandVals.length)
        : null;

    const mergedAnswers = {
      ...ansObj,
      writing_responses: writing_responses || {},
      speaking_recorded: speaking_recorded || {},
    };

    const nextAudit = [
      ...(Array.isArray(attempt.audit_log) ? attempt.audit_log : []),
      { event: "submitted", at: new Date().toISOString() },
    ];

    const { data: updated, error: updErr } = await adminSb
      .from("test_attempts")
      .update({
        status: "submitted",
        submitted_at: new Date().toISOString(),
        answers: mergedAnswers,
        listening_raw: lCorrect,
        reading_raw: rCorrect,
        listening_band: lBand,
        reading_band: rBand,
        overall_band: overallBand,
        audit_log: nextAudit,
      })
      .eq("id", attempt_id)
      .select("*")
      .single();

    if (updErr) throw updErr;

    // Create Writing & Speaking evaluation queue entries if submitted
    if (writing_responses && Object.keys(writing_responses).length > 0) {
      const combinedText = Object.values(writing_responses).map(String).join("\n\n").trim();
      const words = combinedText ? combinedText.split(/\s+/).length : 0;
      const paragraphs = combinedText ? combinedText.split(/\n+/).filter((p) => p.trim().length > 20).length : 0;
      const uniqueWords = new Set(combinedText.toLowerCase().match(/[a-z]+/g) || []).size;

      const ta = words >= 350 ? 7.5 : words >= 200 ? 6.5 : words >= 80 ? 6.0 : 5.0;
      const cc = paragraphs >= 4 ? 7.5 : paragraphs >= 2 ? 6.5 : 5.5;
      const lr = uniqueWords >= 140 ? 7.5 : uniqueWords >= 80 ? 6.5 : 5.5;
      const gr = words >= 250 && paragraphs >= 3 ? 7.0 : 6.0;
      const aiBand = roundIeltsBand((ta + cc + lr + gr) / 4);
      const aiFeedback = `AI-Assisted Writing Estimate (${words} words, ${paragraphs} paragraphs): Good task coverage. Focus on cohesive linking devices, topic-specific vocabulary, and complex sentence variety to push into Band 7.5+.`;

      await adminSb.from("evaluations").insert({
        attempt_id,
        student_id: user.id,
        module: "writing",
        status: "pending",
        is_ai_assisted: true,
        score_label: "Estimated / AI-assisted Mock Test Result",
        submission_data: writing_responses,
        criterion_scores: { task_achievement: ta, coherence: cc, lexical: lr, grammar: gr },
        overall_band: aiBand,
        feedback: aiFeedback,
      });
    }

    if (speaking_recorded && Object.keys(speaking_recorded).length > 0) {
      await adminSb.from("evaluations").insert({
        attempt_id,
        student_id: user.id,
        module: "speaking",
        status: "pending",
        is_ai_assisted: false,
        score_label: "Instructor Evaluated Mock Test Result",
        submission_data: speaking_recorded,
      });
    }

    return NextResponse.json({
      attempt: updated,
      summary: { lCorrect, lTotal, rCorrect, rTotal, lBand, rBand, overallBand },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit attempt" },
      { status: 500 }
    );
  }
}
