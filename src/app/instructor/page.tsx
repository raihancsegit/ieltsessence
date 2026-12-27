import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import InstructorDashboardClient from "@/components/instructor/InstructorDashboardClient";
import { MockTestItem } from "@/components/admin/MockTestBuilderPanel";

export const dynamic = "force-dynamic";

export default async function InstructorDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY)
  );
  if (!hasEnv) {
    redirect("/login?redirect=/instructor");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/instructor");

  const { data: prof } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user.id)
    .single();

  if (!["instructor", "admin"].includes(prof?.role || "")) {
    redirect("/dashboard");
  }

  const reader = createAdminClient();
  const [evalRes, testsRes] = await Promise.all([
    reader
      .from("evaluations")
      .select("id, module, status, overall_band, feedback, submission_data, criterion_scores, created_at, profiles!evaluations_student_id_fkey(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(50),
    reader
      .from("mock_tests")
      .select("id, slug, title, track, mode, is_free, is_published, duration_minutes, settings, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  return (
    <InstructorDashboardClient
      instructorName={prof?.full_name || prof?.email || "Instructor"}
      initialEvaluations={(evalRes.data || []) as never[]}
      initialTests={(testsRes.data || []) as MockTestItem[]}
    />
  );
}
