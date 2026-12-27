import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import AdminDashboardClient, {
  AdminAttemptRow,
  AdminMockTestRow,
  AdminPlanRow,
  AdminProfileRow,
  AdminTransactionRow,
} from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminMaintenanceDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY)
  );

  if (!hasEnv) {
    redirect("/login?redirect=/admin");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?redirect=/admin");
  }

  const { data: currentProfile } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user.id)
    .single();

  if (currentProfile?.role !== "admin") {
    redirect("/dashboard");
  }

  let dbConnected = false;
  let counts = { tests: 0, students: 0, instructors: 0, pendingPayments: 0 };
  let testsList: AdminMockTestRow[] = [];
  let usersList: AdminProfileRow[] = [];
  let txList: AdminTransactionRow[] = [];
  let plansList: AdminPlanRow[] = [];
  let attemptsList: AdminAttemptRow[] = [];

  try {
    const reader = createAdminClient();
    const [testsRes, studentsRes, instructorsRes, txRes, allTestsRes, allUsersRes, allTxRes, allPlansRes, allAttRes] =
      await Promise.all([
        reader.from("mock_tests").select("id", { count: "exact", head: true }),
        reader.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
        reader.from("profiles").select("id", { count: "exact", head: true }).eq("role", "instructor"),
        reader.from("transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
        reader
          .from("mock_tests")
          .select("id, slug, title, track, mode, is_free, is_published, duration_minutes, settings, created_at")
          .order("created_at", { ascending: false })
          .limit(200),
        reader
          .from("profiles")
          .select("id, email, full_name, role, mock_credits, evaluation_credits, target_band, created_at")
          .order("created_at", { ascending: false })
          .limit(200),
        reader
          .from("transactions")
          .select("id, provider, amount_bdt, trx_id, status, created_at, profiles!transactions_user_id_fkey(email, full_name), plans(name, mock_credits, evaluation_credits)")
          .order("created_at", { ascending: false })
          .limit(100),
        reader.from("plans").select("*").order("sort_order", { ascending: true }),
        reader
          .from("test_attempts")
          .select("id, status, overall_band, listening_band, reading_band, writing_band, speaking_band, created_at, profiles(full_name, email), mock_tests(title)")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

    if (!testsRes.error) {
      dbConnected = true;
      counts = {
        tests: testsRes.count ?? 0,
        students: studentsRes.count ?? 0,
        instructors: instructorsRes.count ?? 0,
        pendingPayments: txRes.count ?? 0,
      };
      testsList = (allTestsRes.data || []) as AdminMockTestRow[];
      usersList = (allUsersRes.data || []) as AdminProfileRow[];
      txList = (allTxRes.data || []) as unknown as AdminTransactionRow[];
      plansList = (allPlansRes.data || []) as AdminPlanRow[];
      attemptsList = (allAttRes.data || []) as unknown as AdminAttemptRow[];
    }
  } catch {
    dbConnected = false;
  }

  return (
    <AdminDashboardClient
      dbConnected={dbConnected}
      counts={counts}
      initialTests={testsList}
      initialUsers={usersList}
      initialTransactions={txList}
      initialPlans={plansList}
      initialAttempts={attemptsList}
      adminName={currentProfile?.full_name || currentProfile?.email || "Administrator"}
    />
  );
}
