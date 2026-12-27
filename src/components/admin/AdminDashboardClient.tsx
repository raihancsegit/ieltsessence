"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import MockTestBuilderPanel, { MockTestItem } from "./MockTestBuilderPanel";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  FileDown,
  FileText,
  GraduationCap,
  Layers,
  LogOut,
  Pencil,
  Search,
  Settings,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";

export type AdminMockTestRow = MockTestItem;

export interface AdminProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  mock_credits: number;
  evaluation_credits?: number;
  target_band?: number;
  created_at?: string;
}

export interface AdminTransactionRow {
  id: string;
  provider: string;
  amount_bdt: number;
  trx_id: string;
  status: string;
  created_at: string;
  profiles?: { email?: string; full_name?: string } | { email?: string; full_name?: string }[];
  plans?: { name?: string; mock_credits?: number; evaluation_credits?: number } | { name?: string; mock_credits?: number; evaluation_credits?: number }[];
}

export interface AdminPlanRow {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  mock_credits: number;
  evaluation_credits: number;
  price_bdt: number;
  is_active: boolean;
}

export interface AdminAttemptRow {
  id: string;
  status: string;
  overall_band: number | null;
  listening_band: number | null;
  reading_band: number | null;
  writing_band: number | null;
  speaking_band: number | null;
  created_at: string;
  profiles?: { full_name?: string; email?: string } | { full_name?: string; email?: string }[];
  mock_tests?: { title?: string } | { title?: string }[];
}

interface AdminDashboardClientProps {
  dbConnected: boolean;
  counts: {
    tests: number;
    students: number;
    instructors: number;
    pendingPayments: number;
  };
  initialTests: AdminMockTestRow[];
  initialUsers: AdminProfileRow[];
  initialTransactions?: AdminTransactionRow[];
  initialPlans?: AdminPlanRow[];
  initialAttempts?: AdminAttemptRow[];
  adminName: string;
}

type AdminTab = "tests" | "students" | "staff" | "payments" | "plans" | "reports";
const USERS_PER_PAGE = 8;

export default function AdminDashboardClient({
  dbConnected,
  counts,
  initialTests,
  initialUsers,
  initialTransactions = [],
  initialPlans = [],
  initialAttempts = [],
  adminName,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("tests");
  const [tests, setTests] = useState<AdminMockTestRow[]>(initialTests);
  const [users, setUsers] = useState<AdminProfileRow[]>(initialUsers);
  const [transactions, setTransactions] = useState<AdminTransactionRow[]>(initialTransactions);
  const [plans, setPlans] = useState<AdminPlanRow[]>(initialPlans);
  const [attempts] = useState<AdminAttemptRow[]>(initialAttempts);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [busyTxId, setBusyTxId] = useState<string | null>(null);

  const [studentSearch, setStudentSearch] = useState("");
  const [studentPage, setStudentPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [userMsg, setUserMsg] = useState("");

  // Create Staff / Instructor state
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"instructor" | "admin" | "student">("instructor");
  const [creatingUser, setCreatingUser] = useState(false);

  // Edit User (Student / Instructor) modal state
  const [editingUser, setEditingUser] = useState<AdminProfileRow | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserRole, setEditUserRole] = useState("student");
  const [editUserMockCredits, setEditUserMockCredits] = useState(0);
  const [editUserEvalCredits, setEditUserEvalCredits] = useState(0);
  const [editUserBand, setEditUserBand] = useState(7.0);
  const [editUserPassword, setEditUserPassword] = useState("");
  const [savingUserEdit, setSavingUserEdit] = useState(false);

  const handleSignOut = async () => {
    const sb = createClient();
    await sb.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const enrolledStudents = useMemo(() => {
    const onlyStudents = users.filter((u) => u.role === "student");
    const q = studentSearch.trim().toLowerCase();
    if (!q) return onlyStudents;
    return onlyStudents.filter(
      (u) =>
        (u.full_name || "").toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, studentSearch]);

  const totalStudentPages = Math.max(1, Math.ceil(enrolledStudents.length / USERS_PER_PAGE));
  const safeStudentPage = Math.min(studentPage, totalStudentPages);
  const paginatedStudents = enrolledStudents.slice(
    (safeStudentPage - 1) * USERS_PER_PAGE,
    safeStudentPage * USERS_PER_PAGE
  );

  const staffMembers = useMemo(
    () => users.filter((u) => u.role === "admin" || u.role === "instructor"),
    [users]
  );
  const totalStaffPages = Math.max(1, Math.ceil(staffMembers.length / USERS_PER_PAGE));
  const safeStaffPage = Math.min(staffPage, totalStaffPages);
  const paginatedStaff = staffMembers.slice(
    (safeStaffPage - 1) * USERS_PER_PAGE,
    safeStaffPage * USERS_PER_PAGE
  );

  const handleUpdateUser = async (
    target: AdminProfileRow,
    patch: { role?: string; mock_credits?: number; evaluation_credits?: number }
  ) => {
    setBusyUserId(target.id);
    setUserMsg("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) throw new Error(data.error || "Update failed");
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user : u)));
      setUserMsg(`Updated ${target.full_name || target.email}`);
    } catch (err) {
      setUserMsg(err instanceof Error ? err.message : "Failed to update user");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (target: AdminProfileRow) => {
    if (!confirm(`Permanently delete ${target.role} account "${target.email}"?`)) return;
    setBusyUserId(target.id);
    setUserMsg("");
    try {
      const res = await fetch(`/api/admin/users?id=${target.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setUserMsg(`Deleted account ${target.email}`);
    } catch (err) {
      setUserMsg(err instanceof Error ? err.message : "Failed to delete account");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setUserMsg("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) throw new Error(data.error || "Failed to create account");
      setUsers((prev) => [data.user, ...prev]);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setUserMsg(`Created ${newRole} account: ${data.user.email}`);
    } catch (err) {
      setUserMsg(err instanceof Error ? err.message : "Error creating account");
    } finally {
      setCreatingUser(false);
    }
  };

  const openEditUser = (u: AdminProfileRow) => {
    setEditingUser(u);
    setEditUserName(u.full_name || "");
    setEditUserRole(u.role || "student");
    setEditUserMockCredits(u.mock_credits ?? 0);
    setEditUserEvalCredits(u.evaluation_credits ?? 0);
    setEditUserBand(Number(u.target_band) || 7.0);
    setEditUserPassword("");
  };

  const handleUpdatePlan = async (plan: AdminPlanRow, patch: Partial<AdminPlanRow>) => {
    setBusyPlanId(plan.id);
    setUserMsg("");
    try {
      const res = await fetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plan.id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.plan) throw new Error(data.error || "Failed to update plan");
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? data.plan : p)));
      setUserMsg(`Updated plan "${data.plan.name}"`);
    } catch (err) {
      setUserMsg(err instanceof Error ? err.message : "Error updating plan");
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleVerifyTransaction = async (tx: AdminTransactionRow, action: "verify" | "reject") => {
    setBusyTxId(tx.id);
    setUserMsg("");
    try {
      const res = await fetch("/api/admin/transactions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: tx.id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update transaction");
      setTransactions((prev) =>
        prev.map((row) => (row.id === tx.id ? { ...row, status: data.transaction.status } : row))
      );
      setUserMsg(
        action === "verify"
          ? `Verified TrxID ${tx.trx_id} and credited student account!`
          : `Rejected TrxID ${tx.trx_id}.`
      );
      router.refresh();
    } catch (err) {
      setUserMsg(err instanceof Error ? err.message : "Error processing transaction");
    } finally {
      setBusyTxId(null);
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUserEdit(true);
    setUserMsg("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingUser.id,
          full_name: editUserName,
          role: editUserRole,
          mock_credits: editUserMockCredits,
          evaluation_credits: editUserEvalCredits,
          target_band: editUserBand,
          password: editUserPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) throw new Error(data.error || "Failed to update user");
      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? data.user : u)));
      setEditingUser(null);
      setUserMsg(`Updated ${data.user.full_name || data.user.email}`);
    } catch (err) {
      setUserMsg(err instanceof Error ? err.message : "Error updating user");
    } finally {
      setSavingUserEdit(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-110px)] bg-slate-100 flex flex-col lg:flex-row">
      {/* Left Admin Sidebar */}
      <aside className="w-full lg:w-72 bg-slate-950 text-white p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div className="px-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
              IELTS ESSENCE ADMIN
            </span>
            <h1 className="text-lg font-black !text-white mt-0.5">Maintenance Panel</h1>
            <p className="text-xs text-slate-400 mt-1 truncate">Signed in as {adminName}</p>
          </div>

          <nav className="space-y-1.5 text-[13px]">
            <button
              type="button"
              onClick={() => setActiveTab("tests")}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "tests"
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <FileText className="w-4 h-4 shrink-0" />
                <span>Mock Tests &amp; Content</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 shrink-0">{tests.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("students")}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "students"
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Enrolled Students</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 shrink-0">
                {users.filter((u) => u.role === "student").length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("staff")}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "staff"
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Users className="w-4 h-4 shrink-0" />
                <span>Staff &amp; Instructors</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 shrink-0">
                {staffMembers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("payments")}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "payments"
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>Payments &amp; Verify</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 shrink-0">
                {transactions.filter((t) => t.status === "pending").length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("plans")}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "plans"
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Database className="w-4 h-4 shrink-0" />
                <span>Plans &amp; Pricing</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 shrink-0">{plans.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("reports")}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "reports"
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span>Attempts &amp; Reports</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 shrink-0">{attempts.length}</span>
            </button>

            <div className="pt-4 mt-4 border-t border-white/10 space-y-1">
              <Link
                href="/instructor"
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white text-xs font-medium"
              >
                <Layers className="w-4 h-4 text-amber-400" />
                <span>Instructor Panel</span>
              </Link>
              <Link
                href="/mock-tests"
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white text-xs font-medium"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>Public Test Catalog</span>
              </Link>
              <Link
                href="/api/health/supabase"
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white text-xs font-medium"
              >
                <Settings className="w-4 h-4 text-amber-400" />
                <span>Platform Health API</span>
              </Link>
            </div>
          </nav>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </aside>

      {/* Main Content Area */}
      <section className="flex-1 min-w-0 p-6 sm:p-8 space-y-6 overflow-x-hidden">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              {activeTab === "tests"
                ? "Mock Tests, Audio & Question Bank"
                : activeTab === "students"
                ? "Enrolled Students Control"
                : "Instructors & Staff Accounts"}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Full administrative control over mock tests, audio uploads, students, and instructors
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border ${
              dbConnected
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {dbConnected ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{dbConnected ? "Supabase Connected" : "Supabase Env Pending"}</span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Mock Tests", value: tests.length, icon: Database },
            { label: "Enrolled Students", value: users.filter((u) => u.role === "student").length, icon: GraduationCap },
            { label: "Instructors", value: users.filter((u) => u.role === "instructor").length, icon: Users },
            { label: "Pending Bank / Trx", value: counts.pendingPayments, icon: CreditCard },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <div key={i} className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                  <p className="text-3xl font-black text-slate-900 mt-1">{card.value}</p>
                </div>
                <Icon className="w-7 h-7 text-slate-200" />
              </div>
            );
          })}
        </div>

        {userMsg && activeTab !== "tests" && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {userMsg}
          </div>
        )}

        {/* TAB 1: MOCK TESTS & CONTENT BUILDER */}
        {activeTab === "tests" && (
          <MockTestBuilderPanel tests={tests} setTests={setTests} allowDeleteTest />
        )}

        {/* TAB 2: ENROLLED STUDENTS */}
        {activeTab === "students" && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-black text-slate-900">
                Enrolled Students ({enrolledStudents.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv("enrolled-students.csv", [
                      ["Name", "Email", "Target Band", "Mock Credits", "Eval Credits"],
                      ...enrolledStudents.map((s) => [
                        s.full_name || "",
                        s.email,
                        String(s.target_band || "7.0"),
                        String(s.mock_credits || 0),
                        String(s.evaluation_credits || 0),
                      ]),
                    ])
                  }
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => {
                      setStudentSearch(e.target.value);
                      setStudentPage(1);
                    }}
                    placeholder="Search student name or email..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>
            </div>

            {paginatedStudents.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">No enrolled students found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Mock Credits</th>
                      <th className="py-3 pr-4">Eval Credits</th>
                      <th className="py-3 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedStudents.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4">
                          <p className="font-bold text-slate-900">{s.full_name || s.email}</p>
                          <p className="text-xs text-slate-500">{s.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 text-xs font-bold">
                            {s.mock_credits}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold">
                            {s.evaluation_credits ?? 0}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditUser(s)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyUserId === s.id}
                              onClick={() =>
                                handleUpdateUser(s, { mock_credits: (s.mock_credits || 0) + 1 })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              +1 Mock
                            </button>
                            <button
                              type="button"
                              disabled={busyUserId === s.id}
                              onClick={() =>
                                handleUpdateUser(s, {
                                  evaluation_credits: (s.evaluation_credits || 0) + 1,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              +1 Eval
                            </button>
                            <button
                              type="button"
                              disabled={busyUserId === s.id}
                              onClick={() => handleUpdateUser(s, { role: "instructor" })}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              Make Instructor
                            </button>
                            <button
                              type="button"
                              disabled={busyUserId === s.id}
                              onClick={() => handleDeleteUser(s)}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                              title="Delete Student Account"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalStudentPages > 1 && (
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">
                  Page {safeStudentPage} of {totalStudentPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeStudentPage <= 1}
                    onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={safeStudentPage >= totalStudentPages}
                    onClick={() => setStudentPage((p) => Math.min(totalStudentPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STAFF & INSTRUCTORS */}
        {activeTab === "staff" && (
          <div className="space-y-6">
            {/* Create New Instructor / Staff Form */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <h3 className="text-base font-black text-slate-900">
                Create New Instructor / Staff Account
              </h3>
              <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Instructor Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="instructor@ieltsessence.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as typeof newRole)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="instructor">Instructor</option>
                    <option value="admin">Admin</option>
                    <option value="student">Student</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{creatingUser ? "Creating..." : "Create"}</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <h3 className="text-base font-black text-slate-900">
                Staff &amp; Instructors ({staffMembers.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {paginatedStaff.map((u) => (
                  <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-bold text-slate-900">{u.full_name || u.email}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <select
                        value={u.role}
                        disabled={busyUserId === u.id}
                        onChange={(e) => handleUpdateUser(u, { role: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                      >
                        <option value="instructor">INSTRUCTOR</option>
                        <option value="admin">ADMIN</option>
                        <option value="student">STUDENT</option>
                      </select>
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => handleDeleteUser(u)}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                        title="Delete Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {totalStaffPages > 1 && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Page {safeStaffPage} of {totalStaffPages}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={safeStaffPage <= 1}
                      onClick={() => setStaffPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={safeStaffPage >= totalStaffPages}
                      onClick={() => setStaffPage((p) => Math.min(totalStaffPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {/* TAB 4: PAYMENTS & VERIFICATION */}
        {activeTab === "payments" && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <h3 className="text-base font-black text-slate-900">
              bKash / Nagad / Bank Transactions ({transactions.length})
            </h3>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">No payment transactions submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Plan &amp; Amount</th>
                      <th className="py-3 pr-4">Provider &amp; TrxID</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Verify</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => {
                      const prof = Array.isArray(tx.profiles) ? tx.profiles[0] : tx.profiles;
                      const plan = Array.isArray(tx.plans) ? tx.plans[0] : tx.plans;
                      return (
                        <tr key={tx.id}>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">{prof?.full_name || prof?.email || "Student"}</p>
                            <p className="text-xs text-slate-500">{prof?.email || ""}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">{plan?.name || "Plan"}</p>
                            <p className="text-xs text-slate-500">৳{tx.amount_bdt}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-bold uppercase text-xs text-slate-700">{tx.provider}</p>
                            <p className="text-xs font-mono text-slate-500">{tx.trx_id}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${
                                tx.status === "verified"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : tx.status === "rejected"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {tx.status === "pending" ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyTxId === tx.id}
                                  onClick={() => handleVerifyTransaction(tx, "verify")}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Verify &amp; Credit
                                </button>
                                <button
                                  type="button"
                                  disabled={busyTxId === tx.id}
                                  onClick={() => handleVerifyTransaction(tx, "reject")}
                                  className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">Processed</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PLANS & PRICING */}
        {activeTab === "plans" && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <h3 className="text-base font-black text-slate-900">
              Manage Commercial Plans &amp; Credits ({plans.length})
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              {plans.map((pl) => (
                <div key={pl.id} className="p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-black text-slate-900">{pl.name}</p>
                      <p className="text-xs text-slate-500">{pl.tagline}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busyPlanId === pl.id}
                      onClick={() => handleUpdatePlan(pl, { is_active: !pl.is_active })}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                        pl.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {pl.is_active ? "Active" : "Hidden"}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Price (BDT)</label>
                      <input
                        type="number"
                        defaultValue={pl.price_bdt}
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (v !== pl.price_bdt) handleUpdatePlan(pl, { price_bdt: v });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Mock Credits</label>
                      <input
                        type="number"
                        defaultValue={pl.mock_credits}
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (v !== pl.mock_credits) handleUpdatePlan(pl, { mock_credits: v });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Eval Credits</label>
                      <input
                        type="number"
                        defaultValue={pl.evaluation_credits}
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (v !== pl.evaluation_credits) {
                            handleUpdatePlan(pl, { evaluation_credits: v });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: ATTEMPTS & REPORTS */}
        {activeTab === "reports" && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-black text-slate-900">
                All Student Test Attempts &amp; Scores ({attempts.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  downloadCsv("test-attempts-report.csv", [
                    ["Student", "Email", "Mock Test", "Listening", "Reading", "Writing", "Speaking", "Overall", "Status"],
                    ...attempts.map((a) => {
                      const prof = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
                      const test = Array.isArray(a.mock_tests) ? a.mock_tests[0] : a.mock_tests;
                      return [
                        prof?.full_name || "",
                        prof?.email || "",
                        test?.title || "Mock Test",
                        String(a.listening_band ?? ""),
                        String(a.reading_band ?? ""),
                        String(a.writing_band ?? ""),
                        String(a.speaking_band ?? ""),
                        String(a.overall_band ?? ""),
                        a.status,
                      ];
                    }),
                  ])
                }
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Reports CSV</span>
              </button>
            </div>
            {attempts.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">No test attempts recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Mock Test</th>
                      <th className="py-3 pr-4">Module Bands</th>
                      <th className="py-3 pr-4">Overall</th>
                      <th className="py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attempts.map((a) => {
                      const prof = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
                      const test = Array.isArray(a.mock_tests) ? a.mock_tests[0] : a.mock_tests;
                      return (
                        <tr key={a.id}>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">{prof?.full_name || prof?.email || "Student"}</p>
                            <p className="text-xs text-slate-500">{prof?.email || ""}</p>
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-800">{test?.title || "Mock Test"}</td>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            L: {a.listening_band ?? "—"} • R: {a.reading_band ?? "—"} • W: {a.writing_band ?? "—"} • S: {a.speaking_band ?? "—"}
                          </td>
                          <td className="py-3 pr-4 font-black text-rose-600">{a.overall_band ?? "—"}</td>
                          <td className="py-3 text-right">
                            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-bold uppercase">
                              {a.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Edit Student / Instructor Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                Edit Account ({editingUser.email})
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUserEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Role</label>
                  <select
                    value={editUserRole}
                    onChange={(e) => setEditUserRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="student">Student</option>
                    <option value="instructor">Instructor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Target Band</label>
                  <input
                    type="number"
                    step="0.5"
                    min="4"
                    max="9"
                    value={editUserBand}
                    onChange={(e) => setEditUserBand(Number(e.target.value) || 7.0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mock Credits</label>
                  <input
                    type="number"
                    min={0}
                    value={editUserMockCredits}
                    onChange={(e) => setEditUserMockCredits(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Eval Credits</label>
                  <input
                    type="number"
                    min={0}
                    value={editUserEvalCredits}
                    onChange={(e) => setEditUserEvalCredits(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  New Password (Optional, min 6 chars)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editUserPassword}
                  onChange={(e) => setEditUserPassword(e.target.value)}
                  placeholder="Leave blank to keep existing password"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUserEdit}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingUserEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
