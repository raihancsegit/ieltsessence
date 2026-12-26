import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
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

    if (!["admin", "instructor"].includes(prof?.role || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { test_id } = await request.json();
    if (!test_id) return NextResponse.json({ error: "test_id required" }, { status: 400 });

    const adminSb = createAdminClient();
    const { data: origTest, error: origErr } = await adminSb
      .from("mock_tests")
      .select("*")
      .eq("id", test_id)
      .single();

    if (origErr || !origTest) {
      return NextResponse.json({ error: "Original test not found" }, { status: 404 });
    }

    const newSlug = `${origTest.slug}-copy-${Date.now().toString().slice(-4)}`;
    const { data: newTest, error: insErr } = await adminSb
      .from("mock_tests")
      .insert({
        slug: newSlug,
        title: `${origTest.title} (Copy)`,
        description: origTest.description,
        track: origTest.track,
        mode: origTest.mode,
        difficulty: origTest.difficulty,
        is_free: origTest.is_free,
        is_published: false,
        duration_minutes: origTest.duration_minutes,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (insErr || !newTest) throw insErr || new Error("Failed to duplicate test");

    const { data: origSections } = await adminSb
      .from("test_sections")
      .select("*")
      .eq("test_id", origTest.id)
      .order("sort_order", { ascending: true });

    for (const sec of origSections || []) {
      const { data: newSec } = await adminSb
        .from("test_sections")
        .insert({
          test_id: newTest.id,
          module: sec.module,
          section_number: sec.section_number,
          title: sec.title,
          instructions: sec.instructions,
          passage_or_prompt: sec.passage_or_prompt,
          audio_url: sec.audio_url,
          recommended_words: sec.recommended_words,
          sort_order: sec.sort_order,
        })
        .select("id")
        .single();

      if (newSec) {
        const { data: origQs } = await adminSb
          .from("questions")
          .select("*")
          .eq("section_id", sec.id)
          .order("sort_order", { ascending: true });

        if (origQs && origQs.length > 0) {
          await adminSb.from("questions").insert(
            origQs.map((q) => ({
              section_id: newSec.id,
              question_number: q.question_number,
              question_type: q.question_type,
              prompt: q.prompt,
              options: q.options,
              answer_key: q.answer_key,
              explanation: q.explanation,
              sort_order: q.sort_order,
            }))
          );
        }
      }
    }

    return NextResponse.json({ test: newTest });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to duplicate test" },
      { status: 500 }
    );
  }
}
