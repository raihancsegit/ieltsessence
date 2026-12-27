import React from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import LiveTestRunner, { LiveSection, LiveTestData } from "@/components/mock-tests/LiveTestRunner";

export const dynamic = "force-dynamic";

export default async function LiveMockTestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const adminSb = createAdminClient();
    const { data: testRow } = await adminSb
      .from("mock_tests")
      .select("id, title, track, mode, duration_minutes, is_published, settings")
      .eq("id", id)
      .single();

    if (!testRow) {
      notFound();
    }

    const { data: sectionsData } = await adminSb
      .from("test_sections")
      .select("*")
      .eq("test_id", testRow.id)
      .order("sort_order", { ascending: true });

    const sectionIds = (sectionsData || []).map((s) => s.id);
    let questionsData: Array<Record<string, unknown>> = [];
    if (sectionIds.length > 0) {
      const { data: qs } = await adminSb
        .from("questions")
        .select("*")
        .in("section_id", sectionIds)
        .order("sort_order", { ascending: true });
      questionsData = qs || [];
    }

    const sections: LiveSection[] = (sectionsData || []).map((s) => ({
      id: s.id,
      module: s.module,
      section_number: s.section_number,
      title: s.title,
      instructions: s.instructions || "",
      passage_or_prompt: s.passage_or_prompt || "",
      audio_url: s.audio_url || "",
      recommended_words: s.recommended_words ?? null,
      questions: questionsData
        .filter((q) => q.section_id === s.id)
        .map((q) => ({
          id: String(q.id),
          section_id: String(q.section_id),
          question_number: Number(q.question_number) || 1,
          question_type: String(q.question_type || "mcq"),
          prompt: String(q.prompt || ""),
          options: Array.isArray(q.options) ? q.options.map(String) : [],
          answer_key: Array.isArray(q.answer_key) ? q.answer_key.map(String) : [],
          explanation: String(q.explanation || ""),
        })),
    }));

    const liveTest: LiveTestData = {
      id: testRow.id,
      title: testRow.title,
      track: testRow.track,
      mode: testRow.mode,
      duration_minutes: testRow.duration_minutes || 165,
      allow_audio_replay: Boolean(testRow.settings?.allow_audio_replay),
      sections,
    };

    return <LiveTestRunner test={liveTest} />;
  } catch {
    notFound();
  }
}
