import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SignOutButton from "@/components/shared/SignOutButton";
import { PenTool, Mic, CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function InstructorDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY)
  );
  if (!hasEnv) {
    redirect("/login?redirect=/instructor");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/instructor");

  const { data: prof } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!["instructor", "admin"].includes(prof?.role || "")) {
    redirect("/dashboard");
  }

  const { data: evals } = await supabase
    .from("evaluations")
    .select("id, module, status, created_at")
    .order("created_at", { ascending: false })
    .limit(25);
  const pendingEvaluations = evals || [];

  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">Instructor Portal</span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">
              Writing &amp; Speaking Evaluation Queue
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Assess assigned submissions with IELTS criterion scores (Task Achievement, Coherence, Lexical, Grammar / Fluency, Pronunciation) and return feedback.
            </p>
          </div>
          <SignOutButton />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
            <PenTool className="w-6 h-6 text-amber-600" />
            <div>
              <p className="text-xs text-slate-500">Writing Queue</p>
              <p className="text-xl font-black text-slate-900">
                {pendingEvaluations.filter((e) => e.module === "writing" && e.status !== "completed").length}
              </p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
            <Mic className="w-6 h-6 text-rose-600" />
            <div>
              <p className="text-xs text-slate-500">Speaking Queue</p>
              <p className="text-xl font-black text-slate-900">
                {pendingEvaluations.filter((e) => e.module === "speaking" && e.status !== "completed").length}
              </p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            <div>
              <p className="text-xs text-slate-500">Completed</p>
              <p className="text-xl font-black text-slate-900">
                {pendingEvaluations.filter((e) => e.status === "completed").length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-black text-slate-900 mb-3">Assigned Submissions</h2>
          {pendingEvaluations.length === 0 ? (
            <p className="text-sm text-slate-500">No submissions in queue yet.</p>
          ) : (
            <div className="space-y-2">
              {pendingEvaluations.map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between text-sm">
                  <span className="font-bold capitalize">{ev.module} Submission #{ev.id.slice(0, 8)}</span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold uppercase">{ev.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
