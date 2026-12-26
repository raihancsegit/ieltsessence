"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Layers,
  LogOut,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
} from "lucide-react";

export interface AdminMockTestRow {
  id: string;
  slug: string;
  title: string;
  track: string;
  mode: string;
  is_free: boolean;
  is_published: boolean;
  duration_minutes: number;
  created_at?: string;
}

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

interface QuestionRow {
  id: string;
  section_id: string;
  question_number: number;
  question_type: string;
  prompt: string;
  options: string[];
  answer_key: string[];
  explanation: string;
}

interface SectionRow {
  id: string;
  test_id: string;
  module: "listening" | "reading" | "writing" | "speaking";
  section_number: number;
  title: string;
  instructions: string;
  passage_or_prompt: string;
  audio_url: string;
  recommended_words: number | null;
  questions: QuestionRow[];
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
  adminName: string;
}

type AdminTab = "tests" | "students" | "staff";

const TESTS_PER_PAGE = 5;
const STUDENTS_PER_PAGE = 8;

export default function AdminDashboardClient({
  dbConnected,
  counts,
  initialTests,
  initialUsers,
  adminName,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("tests");

  // Mock Tests state
  const [tests, setTests] = useState<AdminMockTestRow[]>(initialTests);
  const [testSearch, setTestSearch] = useState("");
  const [testPage, setTestPage] = useState(1);

  // Create Test state
  const [title, setTitle] = useState("");
  const [track, setTrack] = useState<"academic" | "general">("academic");
  const [mode, setMode] = useState<"full" | "listening" | "reading" | "writing" | "speaking">("full");
  const [isFree, setIsFree] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  // Content Builder state
  const [editingTest, setEditingTest] = useState<AdminMockTestRow | null>(null);
  const [sections, setSections] = useState<SectionRow[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [contentMsg, setContentMsg] = useState("");

  // New Section form
  const [secModule, setSecModule] = useState<"listening" | "reading" | "writing" | "speaking">("reading");
  const [secTitle, setSecTitle] = useState("");
  const [secInstructions, setSecInstructions] = useState("");
  const [secPassage, setSecPassage] = useState("");
  const [secAudioUrl, setSecAudioUrl] = useState("");
  const [secWords, setSecWords] = useState("");
  const [savingSection, setSavingSection] = useState(false);

  // New Question form
  const [qSectionId, setQSectionId] = useState("");
  const [qNumber, setQNumber] = useState(1);
  const [qType, setQType] = useState("mcq");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState("Option A\nOption B\nOption C");
  const [qAnswer, setQAnswer] = useState("");
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Students & Staff state
  const [users, setUsers] = useState<AdminProfileRow[]>(initialUsers);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPage, setStudentPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [updatingStudentId, setUpdatingStudentId] = useState<string | null>(null);

  const handleSignOut = async () => {
    const sb = createClient();
    await sb.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  // Filtered & Paginated Mock Tests
  const filteredTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    if (!q) return tests;
    return tests.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.track.toLowerCase().includes(q) ||
        t.mode.toLowerCase().includes(q)
    );
  }, [tests, testSearch]);

  const totalTestPages = Math.max(1, Math.ceil(filteredTests.length / TESTS_PER_PAGE));
  const safeTestPage = Math.min(testPage, totalTestPages);
  const paginatedTests = filteredTests.slice(
    (safeTestPage - 1) * TESTS_PER_PAGE,
    safeTestPage * TESTS_PER_PAGE
  );

  // Filtered & Paginated Enrolled Students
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

  const totalStudentPages = Math.max(1, Math.ceil(enrolledStudents.length / STUDENTS_PER_PAGE));
  const safeStudentPage = Math.min(studentPage, totalStudentPages);
  const paginatedStudents = enrolledStudents.slice(
    (safeStudentPage - 1) * STUDENTS_PER_PAGE,
    safeStudentPage * STUDENTS_PER_PAGE
  );

  // Staff list
  const staffMembers = useMemo(
    () => users.filter((u) => u.role === "admin" || u.role === "instructor"),
    [users]
  );
  const totalStaffPages = Math.max(1, Math.ceil(staffMembers.length / STUDENTS_PER_PAGE));
  const safeStaffPage = Math.min(staffPage, totalStaffPages);
  const paginatedStaff = staffMembers.slice(
    (safeStaffPage - 1) * STUDENTS_PER_PAGE,
    safeStaffPage * STUDENTS_PER_PAGE
  );

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/mock-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, track, mode, is_free: isFree, duration_minutes: 165 }),
      });
      const rawText = await res.text();
      let data: { test?: AdminMockTestRow; error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`Server error (${res.status}): Please check Supabase configuration.`);
      }
      if (!res.ok || !data.test) throw new Error(data.error || `Failed (${res.status})`);
      setTests((prev) => [data.test!, ...prev]);
      setTitle("");
      setTestPage(1);
      setMsg("Mock Test created! Click 'Manage Content' below to add passages, audio & questions.");
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error creating test");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (t: AdminMockTestRow) => {
    const res = await fetch("/api/admin/mock-tests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, is_published: !t.is_published }),
    });
    if (res.ok) {
      const data = await res.json();
      setTests((prev) => prev.map((row) => (row.id === t.id ? data.test : row)));
      router.refresh();
    }
  };

  const openContentBuilder = async (test: AdminMockTestRow) => {
    setEditingTest(test);
    setLoadingContent(true);
    setContentMsg("");
    try {
      const res = await fetch(`/api/admin/mock-tests/${test.id}/sections`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load sections");
      const loaded: SectionRow[] = data.sections || [];
      setSections(loaded);
      if (loaded.length > 0) setQSectionId(loaded[0].id);
    } catch (err) {
      setContentMsg(err instanceof Error ? err.message : "Failed to load content");
    } finally {
      setLoadingContent(false);
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTest || !secTitle.trim()) return;
    setSavingSection(true);
    setContentMsg("");
    try {
      const res = await fetch(`/api/admin/mock-tests/${editingTest.id}/sections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_section",
          module: secModule,
          section_number: sections.filter((s) => s.module === secModule).length + 1,
          title: secTitle,
          instructions: secInstructions,
          passage_or_prompt: secPassage,
          audio_url: secAudioUrl,
          recommended_words: secWords ? Number(secWords) : null,
          sort_order: sections.length + 1,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.section) throw new Error(data.error || "Failed to add section");
      setSections((prev) => [...prev, data.section]);
      setQSectionId(data.section.id);
      setSecTitle("");
      setSecInstructions("");
      setSecPassage("");
      setSecAudioUrl("");
      setSecWords("");
      setContentMsg("Section added! You can now add questions to it below.");
    } catch (err) {
      setContentMsg(err instanceof Error ? err.message : "Error adding section");
    } finally {
      setSavingSection(false);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTest || !qSectionId || !qPrompt.trim()) return;
    setSavingQuestion(true);
    setContentMsg("");
    try {
      const res = await fetch(`/api/admin/mock-tests/${editingTest.id}/sections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_question",
          section_id: qSectionId,
          question_number: qNumber,
          question_type: qType,
          prompt: qPrompt,
          options: qType === "mcq" || qType === "tfng" ? qOptions : "",
          answer_key: qAnswer,
          sort_order: qNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.question) throw new Error(data.error || "Failed to add question");
      setSections((prev) =>
        prev.map((sec) =>
          sec.id === qSectionId
            ? { ...sec, questions: [...(sec.questions || []), data.question] }
            : sec
        )
      );
      setQNumber((n) => n + 1);
      setQPrompt("");
      setQAnswer("");
      setContentMsg("Question added to section!");
    } catch (err) {
      setContentMsg(err instanceof Error ? err.message : "Error adding question");
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteContentItem = async (type: "section" | "question", itemId: string) => {
    if (!editingTest) return;
    const res = await fetch(
      `/api/admin/mock-tests/${editingTest.id}/sections?type=${type}&itemId=${itemId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      if (type === "section") {
        setSections((prev) => prev.filter((s) => s.id !== itemId));
      } else {
        setSections((prev) =>
          prev.map((s) => ({
            ...s,
            questions: (s.questions || []).filter((q) => q.id !== itemId),
          }))
        );
      }
    }
  };

  const handleAddCredit = async (student: AdminProfileRow) => {
    setUpdatingStudentId(student.id);
    try {
      const res = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: student.id,
          mock_credits: (student.mock_credits || 0) + 1,
          evaluation_credits: student.evaluation_credits || 0,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setUsers((prev) => prev.map((u) => (u.id === student.id ? data.student : u)));
      }
    } finally {
      setUpdatingStudentId(null);
    }
  };

  return (
    <main className="min-h-[calc(100vh-110px)] bg-slate-100 flex flex-col lg:flex-row">
      {/* Left Admin Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-950 text-white p-6 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
              IELTS ESSENCE ADMIN
            </span>
            <h1 className="text-lg font-black !text-white mt-0.5">Maintenance Panel</h1>
            <p className="text-xs text-slate-400 mt-1">Signed in as {adminName}</p>
          </div>

          <nav className="space-y-1.5 text-sm">
            <button
              type="button"
              onClick={() => {
                setActiveTab("tests");
                setEditingTest(null);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "tests"
                  ? "bg-amber-400 text-slate-950 font-bold"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <FileText className="w-4 h-4" />
                <span>Mock Tests &amp; Content</span>
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-black/15">{tests.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("students")}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "students"
                  ? "bg-amber-400 text-slate-950 font-bold"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <GraduationCap className="w-4 h-4" />
                <span>Enrolled Students</span>
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-black/15">
                {users.filter((u) => u.role === "student").length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("staff")}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                activeTab === "staff"
                  ? "bg-amber-400 text-slate-950 font-bold"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4" />
                <span>Staff &amp; Instructors</span>
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-black/15">
                {staffMembers.length}
              </span>
            </button>

            <div className="pt-4 mt-4 border-t border-white/10 space-y-1">
              <Link
                href="/instructor"
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white text-xs font-medium"
              >
                <Layers className="w-4 h-4 text-amber-400" />
                <span>Instructor Queue</span>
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
        {/* Top Status Header */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              {activeTab === "tests"
                ? editingTest
                  ? `Content Builder: ${editingTest.title}`
                  : "Mock Tests & Question Bank"
                : activeTab === "students"
                ? "Enrolled Students Directory"
                : "Instructors & Administrators"}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {activeTab === "tests"
                ? "Create mock tests, manage Listening/Reading/Writing/Speaking sections, passages & answer keys"
                : activeTab === "students"
                ? "View enrolled students, mock credits, target bands and manage access"
                : "Manage IELTS evaluators and platform administrators"}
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
            { label: "Mock Tests", value: counts.tests, icon: Database },
            { label: "Enrolled Students", value: counts.students, icon: GraduationCap },
            { label: "Instructors", value: counts.instructors, icon: Users },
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

        {/* TAB 1: MOCK TESTS & CONTENT BUILDER */}
        {activeTab === "tests" && !editingTest && (
          <div className="space-y-6">
            {/* Create Test Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <h3 className="text-base font-black text-slate-900">Create &amp; Publish Mock Test</h3>
              <form onSubmit={handleCreateTest} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Test Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Cambridge 20 • Academic Mock Test 02"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Track</label>
                  <select
                    value={track}
                    onChange={(e) => setTrack(e.target.value as "academic" | "general")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="academic">Academic</option>
                    <option value="general">General</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mode</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as typeof mode)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="full">Full 4-Module</option>
                    <option value="listening">Listening</option>
                    <option value="reading">Reading</option>
                    <option value="writing">Writing</option>
                    <option value="speaking">Speaking</option>
                  </select>
                </div>
                <div className="sm:col-span-1 flex items-center gap-1.5 pb-2">
                  <input
                    id="isFreeTest"
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <label htmlFor="isFreeTest" className="text-xs font-bold text-slate-700">Free</label>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{saving ? "Saving..." : "Add Test"}</span>
                  </button>
                </div>
              </form>
              {msg && <p className="text-xs font-bold text-emerald-700">{msg}</p>}
            </div>

            {/* Paginated Mock Tests List */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-base font-black text-slate-900">
                  Live Mock Tests ({filteredTests.length})
                </h3>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={testSearch}
                    onChange={(e) => {
                      setTestSearch(e.target.value);
                      setTestPage(1);
                    }}
                    placeholder="Search mock tests..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              {paginatedTests.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No mock tests found.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {paginatedTests.map((t) => (
                    <div key={t.id} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{t.title}</p>
                        <p className="text-xs text-slate-500 uppercase mt-0.5">
                          {t.track} • {t.mode} • {t.duration_minutes} mins • {t.is_free ? "Free" : "Paid"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openContentBuilder(t)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5 text-amber-400" />
                          <span>Manage Content</span>
                        </button>
                        <Link
                          href={`/mock-tests/${t.id}`}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => togglePublish(t)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            t.is_published
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {t.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{t.is_published ? "Published" : "Draft"}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Pagination Controls */}
              {totalTestPages > 1 && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">
                    Page {safeTestPage} of {totalTestPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeTestPage <= 1}
                      onClick={() => setTestPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={safeTestPage >= totalTestPages}
                      onClick={() => setTestPage((p) => Math.min(totalTestPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CONTENT BUILDER VIEW */}
        {activeTab === "tests" && editingTest && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditingTest(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Mock Tests List</span>
              </button>
              <Link
                href={`/mock-tests/${editingTest.id}`}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Live Exam View</span>
              </Link>
            </div>

            {contentMsg && (
              <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                {contentMsg}
              </div>
            )}

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Add Section Form */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
                <h3 className="text-base font-black text-slate-900">1. Add Module Section / Passage</h3>
                <form onSubmit={handleAddSection} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Module</label>
                      <select
                        value={secModule}
                        onChange={(e) => setSecModule(e.target.value as typeof secModule)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value="listening">Listening</option>
                        <option value="reading">Reading</option>
                        <option value="writing">Writing</option>
                        <option value="speaking">Speaking</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Min Words (Writing)</label>
                      <input
                        type="number"
                        value={secWords}
                        onChange={(e) => setSecWords(e.target.value)}
                        placeholder="e.g. 150 or 250"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Section Title</label>
                    <input
                      type="text"
                      required
                      value={secTitle}
                      onChange={(e) => setSecTitle(e.target.value)}
                      placeholder="e.g. Reading Passage 1: Urban Micro-Forests"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Passage / Writing Prompt / Speaking Cue Card
                    </label>
                    <textarea
                      rows={4}
                      value={secPassage}
                      onChange={(e) => setSecPassage(e.target.value)}
                      placeholder="Paste full reading passage, writing task prompt, or speaking cue card..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Audio URL (Listening only, optional MP3 link)
                    </label>
                    <input
                      type="text"
                      value={secAudioUrl}
                      onChange={(e) => setSecAudioUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Instructions (Optional)</label>
                    <input
                      type="text"
                      value={secInstructions}
                      onChange={(e) => setSecInstructions(e.target.value)}
                      placeholder="e.g. Answer questions 1-5 based on the passage."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingSection}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingSection ? "Saving Section..." : "+ Add Section"}
                  </button>
                </form>
              </div>

              {/* Add Question Form */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
                <h3 className="text-base font-black text-slate-900">2. Add Question to Section</h3>
                {sections.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    First add at least one section on the left, then you can attach questions to it.
                  </p>
                ) : (
                  <form onSubmit={handleAddQuestion} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Target Section</label>
                      <select
                        value={qSectionId}
                        onChange={(e) => setQSectionId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        {sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.module.toUpperCase()}] {s.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Question #</label>
                        <input
                          type="number"
                          min={1}
                          value={qNumber}
                          onChange={(e) => setQNumber(Number(e.target.value) || 1)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Question Type</label>
                        <select
                          value={qType}
                          onChange={(e) => setQType(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                        >
                          <option value="mcq">Multiple Choice (MCQ)</option>
                          <option value="tfng">TRUE / FALSE / NOT GIVEN</option>
                          <option value="completion">Fill in the Blank</option>
                          <option value="short_answer">Short Answer</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Question Prompt</label>
                      <textarea
                        rows={2}
                        required
                        value={qPrompt}
                        onChange={(e) => setQPrompt(e.target.value)}
                        placeholder="Enter question text..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    {(qType === "mcq" || qType === "tfng") && (
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          Options (One per line)
                        </label>
                        <textarea
                          rows={3}
                          value={qType === "tfng" ? "TRUE\nFALSE\nNOT GIVEN" : qOptions}
                          onChange={(e) => setQOptions(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Correct Answer Key</label>
                      <input
                        type="text"
                        required
                        value={qAnswer}
                        onChange={(e) => setQAnswer(e.target.value)}
                        placeholder="Exact option or word (e.g. Option B or TRUE)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingQuestion}
                      className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {savingQuestion ? "Saving Question..." : "+ Add Question"}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Existing Sections & Questions */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <h3 className="text-base font-black text-slate-900">
                Existing Sections &amp; Questions ({sections.length})
              </h3>
              {loadingContent ? (
                <p className="text-sm text-slate-500">Loading test content...</p>
              ) : sections.length === 0 ? (
                <p className="text-sm text-slate-500">No sections added yet for this mock test.</p>
              ) : (
                <div className="space-y-4">
                  {sections.map((sec) => (
                    <div key={sec.id} className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                            {sec.module} • Section {sec.section_number}
                          </span>
                          <h4 className="font-bold text-slate-900 mt-1">{sec.title}</h4>
                          {sec.passage_or_prompt && (
                            <p className="text-xs text-slate-600 mt-1 line-clamp-2">{sec.passage_or_prompt}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteContentItem("section", sec.id)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete Section"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {sec.questions && sec.questions.length > 0 && (
                        <div className="pl-3 border-l-2 border-slate-200 space-y-2">
                          {sec.questions.map((q) => (
                            <div
                              key={q.id}
                              className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs"
                            >
                              <div>
                                <span className="font-bold text-slate-900">Q{q.question_number}. </span>
                                <span className="text-slate-700">{q.prompt}</span>
                                <span className="ml-2 text-emerald-700 font-bold">
                                  [Ans: {Array.isArray(q.answer_key) ? q.answer_key.join(", ") : ""}]
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteContentItem("question", q.id)}
                                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ENROLLED STUDENTS (SEPARATE MENU + PAGINATION) */}
        {activeTab === "students" && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-black text-slate-900">
                Enrolled Students ({enrolledStudents.length})
              </h3>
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

            {paginatedStudents.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">No enrolled students found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-3 pr-4">Student</th>
                      <th className="py-3 pr-4">Target Band</th>
                      <th className="py-3 pr-4">Mock Credits</th>
                      <th className="py-3 pr-4">Eval Credits</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedStudents.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4">
                          <p className="font-bold text-slate-900">{s.full_name || s.email}</p>
                          <p className="text-xs text-slate-500">{s.email}</p>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-700">
                          {s.target_band || "7.0"}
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
                          <button
                            type="button"
                            disabled={updatingStudentId === s.id}
                            onClick={() => handleAddCredit(s)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {updatingStudentId === s.id ? "Updating..." : "+1 Mock Credit"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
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
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <h3 className="text-base font-black text-slate-900">
              Staff &amp; Instructors ({staffMembers.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {paginatedStaff.map((u) => (
                <div key={u.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{u.full_name || u.email}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 font-bold uppercase">
                    {u.role}
                  </span>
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
        )}
      </section>
    </main>
  );
}
