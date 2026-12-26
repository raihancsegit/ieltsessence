import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import AdminMockTestsManager from "@/components/admin/AdminMockTestsManager";
import { Database, Users, FileText, CreditCard, CheckCircle2, AlertTriangle, Settings } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminMaintenanceDashboardPage() {
  const hasEnv = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY)
  );

  if (!hasEnv) {
    redirect("/login?redirect=/admin");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?redirect=/admin");
  }

  const { data: currentProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (currentProfile?.role !== "admin") {
    redirect("/dashboard");
  }

  let dbConnected = false;
  let counts = { tests: 0, students: 0, instructors: 0, pendingPayments: 0 };
  let testsList: Array<{
    id: string;
    slug: string;
    title: string;
    track: string;
    mode: string;
    is_free: boolean;
    is_published: boolean;
    duration_minutes: number;
  }> = [];
  let usersList: Array<{ id: string; email: string; full_name: string; role: string; mock_credits: number }> = [];

  try {
    const reader = createAdminClient();
    const [testsRes, studentsRes, instructorsRes, txRes, allTestsRes, allUsersRes] = await Promise.all([
      reader.from("mock_tests").select("id", { count: "exact", head: true }),
      reader.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
      reader.from("profiles").select("id", { count: "exact", head: true }).eq("role", "instructor"),
      reader.from("transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      reader.from("mock_tests").select("id, slug, title, track, mode, is_free, is_published, duration_minutes").order("created_at", { ascending: false }).limit(20),
      reader.from("profiles").select("id, email, full_name, role, mock_credits").order("created_at", { ascending: false }).limit(20),
    ]);
    if (!testsRes.error) {
      dbConnected = true;
      counts = {
        tests: testsRes.count ?? 0,
        students: studentsRes.count ?? 0,
        instructors: instructorsRes.count ?? 0,
        pendingPayments: txRes.count ?? 0,
      };
      testsList = allTestsRes.data || [];
      usersList = allUsersRes.data || [];
    }
  } catch {
    dbConnected = false;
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
            { label: "Instructor Queue", icon: Users, href: "/instructor" },
            { label: "Student Portal", icon: CreditCard, href: "/dashboard" },
            { label: "Platform Health API", icon: Settings, href: "/api/health/supabase" },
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

        <AdminMockTestsManager initialTests={testsList} />

        {/* Users & Roles Table */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <h3 className="text-base font-black text-slate-900 mb-4">Users &amp; Roles ({usersList.length})</h3>
          {usersList.length === 0 ? (
            <p className="text-sm text-slate-500">No users found.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {usersList.map((u) => (
                <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{u.full_name || u.email}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 font-bold uppercase">
                      {u.role}
                    </span>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                      {u.mock_credits} Credits
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
