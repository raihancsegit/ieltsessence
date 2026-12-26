import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import StudentDashboardClient from "@/components/dashboard/StudentDashboardClient";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY)
  );
  if (!hasEnv) {
    redirect("/login?redirect=/dashboard");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/dashboard");

  const adminSb = createAdminClient();
  const [profRes, attRes, evalRes, txRes] = await Promise.all([
    adminSb
      .from("profiles")
      .select("full_name, email, role, mock_credits, evaluation_credits, target_band")
      .eq("id", user.id)
      .single(),
    adminSb
      .from("test_attempts")
      .select(
        "id, status, listening_band, reading_band, writing_band, speaking_band, overall_band, created_at, mock_tests(title)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    adminSb
      .from("evaluations")
      .select("id, module, status, overall_band, feedback, criterion_scores, created_at")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    adminSb
      .from("transactions")
      .select("id, provider, amount_bdt, trx_id, status, created_at, plans(name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <StudentDashboardClient
      profile={{
        full_name: profRes.data?.full_name || "Student",
        email: profRes.data?.email || user.email || "",
        role: profRes.data?.role || "student",
        mock_credits: profRes.data?.mock_credits ?? 0,
        evaluation_credits: profRes.data?.evaluation_credits ?? 0,
        target_band: Number(profRes.data?.target_band) || 7.0,
      }}
      attempts={(attRes.data || []) as never[]}
      evaluations={(evalRes.data || []) as never[]}
      transactions={(txRes.data || []) as never[]}
    />
  );
}
