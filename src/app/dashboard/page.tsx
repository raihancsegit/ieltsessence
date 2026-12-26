import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SignOutButton from "@/components/shared/SignOutButton";
import { Award, BookOpen, Clock, FileCheck, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY)
  );
  if (!hasEnv) {
    redirect("/login?redirect=/dashboard");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/dashboard");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role, mock_credits, evaluation_credits, target_band")
    .eq("id", user.id)
    .single();

  const { data: att } = await supabase
    .from("test_attempts")
    .select("id, status, overall_band, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const attempts = att || [];

  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <span className="text-xs font-bold text-rose-600 uppercase tracking-wider">Student Portal</span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">
              Welcome back, {profile?.full_name || "Student"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Target Band: {profile?.target_band ?? 7.0}+ • {profile?.email || "Connect Supabase to load live profile"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/mock-tests/demo" className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black">
              Interactive 4-Module Demo
            </Link>
            <Link href="/mock-tests" className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold">
              Browse Mock Tests
            </Link>
            {profile?.role === "admin" && (
              <Link href="/admin" className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Dashboard
              </Link>
            )}
            <SignOutButton />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: BookOpen, label: "Mock Credits Remaining", value: String(profile?.mock_credits ?? 0), color: "text-blue-600 bg-blue-50" },
            { icon: FileCheck, label: "Evaluation Credits", value: String(profile?.evaluation_credits ?? 0), color: "text-emerald-600 bg-emerald-50" },
            { icon: Clock, label: "Tests Attempted", value: String(attempts.length), color: "text-purple-600 bg-purple-50" },
            { icon: Award, label: "Target Band", value: String(profile?.target_band ?? "7.0"), color: "text-amber-600 bg-amber-50" },
          ].map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-4">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${stat.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">{stat.label}</p>
                  <p className="text-2xl font-black text-slate-900">{stat.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-lg font-black text-slate-900 mb-4">Recent Mock Test Attempts</h2>
          {attempts.length === 0 ? (
            <p className="text-sm text-slate-500">No mock test attempts recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {attempts.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-800">Attempt #{a.id.slice(0, 8)}</span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-bold uppercase">{a.status}</span>
                  <span className="font-black text-rose-600">Band: {a.overall_band ?? "Pending"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
