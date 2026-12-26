import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized: Please login first", status: 401 as const };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!["admin", "instructor"].includes(profile?.role || "")) {
      return { error: "Forbidden: Staff role required", status: 403 as const };
    }
    return { user };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Supabase configuration missing",
      status: 500 as const,
    };
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id: testId } = await context.params;
    const adminSb = createAdminClient();

    const { data: sections, error: secErr } = await adminSb
      .from("test_sections")
      .select("*")
      .eq("test_id", testId)
      .order("sort_order", { ascending: true });

    if (secErr) throw secErr;

    const sectionIds = (sections || []).map((s) => s.id);
    let questionsList: Array<Record<string, unknown>> = [];
    if (sectionIds.length > 0) {
      const { data: qs, error: qErr } = await adminSb
        .from("questions")
        .select("*")
        .in("section_id", sectionIds)
        .order("sort_order", { ascending: true });
      if (qErr) throw qErr;
      questionsList = qs || [];
    }

    const combined = (sections || []).map((sec) => ({
      ...sec,
      questions: questionsList.filter((q) => q.section_id === sec.id),
    }));

    return NextResponse.json({ sections: combined });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load sections" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id: testId } = await context.params;
    const body = await request.json();
    const adminSb = createAdminClient();

    if (body.action === "create_question") {
      const sectionId = String(body.section_id || "");
      const prompt = String(body.prompt || "").trim();
      if (!sectionId || !prompt) {
        return NextResponse.json({ error: "Section and question prompt are required" }, { status: 400 });
      }

      const rawOptions = Array.isArray(body.options)
        ? body.options
        : String(body.options || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);

      const rawAnswer = String(body.answer_key || "").trim();
      const answerKey = rawAnswer ? [rawAnswer] : [];

      const { data, error } = await adminSb
        .from("questions")
        .insert({
          section_id: sectionId,
          question_number: Number(body.question_number) || 1,
          question_type: String(body.question_type || "mcq"),
          prompt,
          options: rawOptions,
          answer_key: answerKey,
          explanation: String(body.explanation || "").trim(),
          sort_order: Number(body.sort_order) || Number(body.question_number) || 1,
        })
        .select("*")
        .single();

      if (error) throw error;
      return NextResponse.json({ question: data });
    }

    // Default: create_section
    const moduleName = ["listening", "reading", "writing", "speaking"].includes(body.module)
      ? body.module
      : "reading";
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Section title is required" }, { status: 400 });
    }

    const { data, error } = await adminSb
      .from("test_sections")
      .insert({
        test_id: testId,
        module: moduleName,
        section_number: Number(body.section_number) || 1,
        title,
        instructions: String(body.instructions || "").trim(),
        passage_or_prompt: String(body.passage_or_prompt || "").trim(),
        audio_url: String(body.audio_url || "").trim(),
        recommended_words: body.recommended_words ? Number(body.recommended_words) : null,
        sort_order: Number(body.sort_order) || 1,
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ section: { ...data, questions: [] } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save test content" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  _context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const itemId = searchParams.get("itemId");

    if (!itemId || !["section", "question"].includes(String(type))) {
      return NextResponse.json({ error: "Invalid delete parameters" }, { status: 400 });
    }

    const adminSb = createAdminClient();
    const table = type === "section" ? "test_sections" : "questions";
    const { error } = await adminSb.from(table).delete().eq("id", itemId);
    if (error) throw error;

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete item" },
      { status: 500 }
    );
  }
}
