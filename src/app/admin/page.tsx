import React from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Database, Users, FileText, CreditCard, CheckCircle2, AlertTriangle, Settings } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminMaintenanceDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY)
  );

  let dbConnected = false;
  let counts = { tests: 0, students: 0, instructors: 0, pendingPayments: 0 };

  if (hasEnv) {
    try {
      const supabase = await createClient();
      const [testsRes, studentsRes, instructorsRes, txRes] = await Promise.all([
        supabase.from("mock_tests").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "instructor"),
        supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      if (!testsRes.error) {
        dbConnected = true;
        counts = {
          tests: testsRes.count ?? 0,
          students: studentsRes.count ?? 0,
          instructors: instructorsRes.count ?? 0,
          pendingPayments: txRes.count ?? 0,
        };
      }
    } catch {
      dbConnected = false;
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      {/* Left Maintenance Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-950 text-white p-6 space-y-6 shrink-0">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
            IELTS ESSENCE
          </span>
          <h1 className="text-lg font-black mt-0.5">Maintenance Admin</h1>
        </div>
        <nav className="space-y-1.5 text-sm">
          {[
            { label: "Overview & DB Status", icon: Database, href: "/admin" },
            { label: "Tests & Question Bank", icon: FileText, href: "/mock-tests" },
            { label: "Students & Instructors", icon: Users, href: "/instructor" },
            { label: "Payments & Bank Verify", icon: CreditCard, href: "/admin" },
            { label: "Platform Settings", icon: Settings, href: "/admin" },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <Link
                key={i}
                href={item.href}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white font-medium transition-colors"
              >
                <Icon className="w-4 h-4 text-amber-400" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Maintenance Content */}
      <section className="flex-1 p-6 sm:p-8 space-y-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">Administrator Maintenance Dashboard</h2>
            <p className="text-xs text-slate-500 mt-1">
              Manage Mock Tests, Question Bank, Answer Keys, Plans, bKash/Nagad/Bank Payments &amp; Reports
            </p>
          </div>
          <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border ${
            dbConnected
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-amber-50 text-amber-800 border-amber-200"
          }`}>
            {dbConnected ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{dbConnected ? "Supabase Connected" : "Supabase Env Pending"}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Mock Tests", value: counts.tests },
            { label: "Registered Students", value: counts.students },
            { label: "Instructors", value: counts.instructors },
            { label: "Pending Bank / Trx", value: counts.pendingPayments },
          ].map((card, i) => (
            <div key={i} className="bg-white rounded-2xl p-5 border border-slate-200">
              <p className="text-xs font-semibold text-slate-500">{card.label}</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{card.value}</p>
            </div>
          ))}
        </div>

        {!dbConnected && (
          <div className="bg-white rounded-2xl p-6 border border-amber-200 space-y-2">
            <h3 className="text-sm font-black text-slate-900">Quick Supabase Setup Steps:</h3>
            <ol className="list-decimal list-inside text-xs text-slate-600 space-y-1">
              <li>Create a project in Supabase and run <code className="bg-slate-100 px-1.5 py-0.5 rounded">supabase/schema.sql</code> in SQL Editor.</li>
              <li>Copy <code className="bg-slate-100 px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_URL</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and <code className="bg-slate-100 px-1.5 py-0.5 rounded">SUPABASE_SERVICE_ROLE_KEY</code> into <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env.local</code> and Vercel Environment Variables.</li>
              <li>Test live status anytime at <code className="bg-slate-100 px-1.5 py-0.5 rounded">/api/health/supabase</code>.</li>
            </ol>
          </div>
        )}
      </section>
    </main>
  );
}
