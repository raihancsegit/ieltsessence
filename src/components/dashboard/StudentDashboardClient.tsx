"use client";

import React, { useState } from "react";
import Link from "next/link";
import SignOutButton from "@/components/shared/SignOutButton";
import {
  Award,
  BarChart3,
  BookOpen,
  Clock,
  CreditCard,
  FileCheck,
  FileDown,
  PenTool,
  ShieldCheck,
  User,
} from "lucide-react";

interface StudentProfile {
  full_name: string;
  email: string;
  role: string;
  mock_credits: number;
  evaluation_credits: number;
  target_band: number;
}

interface AttemptRow {
  id: string;
  status: string;
  listening_band: number | null;
  reading_band: number | null;
  writing_band: number | null;
  speaking_band: number | null;
  overall_band: number | null;
  created_at: string;
  mock_tests?: { title?: string } | { title?: string }[];
}

interface EvalRow {
  id: string;
  module: string;
  status: string;
  overall_band: number | null;
  feedback: string;
  criterion_scores: Record<string, number>;
  created_at: string;
}

interface TxRow {
  id: string;
  provider: string;
  amount_bdt: number;
  trx_id: string;
  status: string;
  created_at: string;
  plans?: { name?: string } | { name?: string }[];
}

export default function StudentDashboardClient({
  profile,
  attempts,
  evaluations,
  transactions,
}: {
  profile: StudentProfile;
  attempts: AttemptRow[];
  evaluations: EvalRow[];
  transactions: TxRow[];
}) {
  const [tab, setTab] = useState<"overview" | "results" | "evaluations" | "payments" | "profile">("overview");
  const [printAttempt, setPrintAttempt] = useState<AttemptRow | null>(null);
  const [editName, setEditName] = useState(profile.full_name);
  const [editTarget, setEditTarget] = useState(profile.target_band || 7.0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [speakSlot, setSpeakSlot] = useState("");
  const [bookingSpeak, setBookingSpeak] = useState(false);
  const [speakMsg, setSpeakMsg] = useState("");

  const handleBookSpeaking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!speakSlot.trim()) return;
    setBookingSpeak(true);
    setSpeakMsg("");
    try {
      const res = await fetch("/api/counselling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.full_name,
          phone: profile.email,
          targetBand: String(profile.target_band || 7.0),
          source: `Live Speaking Session Request (${speakSlot})`,
        }),
      });
      if (res.ok) {
        setSpeakMsg("Live Speaking session request submitted! Our instructor team will confirm your slot.");
        setSpeakSlot("");
      } else {
        setSpeakMsg("Failed to submit request. Please try again.");
      }
    } finally {
      setBookingSpeak(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg("");
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: editName, target_band: editTarget }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setProfileMsg("Profile updated successfully!");
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePrintReport = (att: AttemptRow) => {
    setPrintAttempt(att);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs print:hidden">
          <div>
            <span className="text-xs font-bold text-rose-600 uppercase tracking-wider">Student Portal</span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">
              Welcome back, {profile.full_name || "Student"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Target Band: {profile.target_band ?? 7.0}+ • {profile.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/mock-tests/demo"
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
            >
              Interactive 4-Module Demo
            </Link>
            <Link
              href="/mock-tests"
              className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Browse Mock Tests
            </Link>
            {profile.role === "admin" && (
              <Link
                href="/admin"
                className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Admin
              </Link>
            )}
            <SignOutButton />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 print:hidden">
          {[
            { key: "overview" as const, label: "Overview & Analytics", icon: BarChart3 },
            { key: "results" as const, label: `My Results & PDF (${attempts.length})`, icon: Award },
            { key: "evaluations" as const, label: `Evaluations (${evaluations.length})`, icon: PenTool },
            { key: "payments" as const, label: `Payments (${transactions.length})`, icon: CreditCard },
            { key: "profile" as const, label: "Profile Settings", icon: User },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                tab === key
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Printable Report View (only visible when printing or previewing) */}
        {printAttempt && (
          <div className="bg-white rounded-2xl border-2 border-slate-900 p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase text-rose-600">
                  IELTS ESSENCE • Official Mock Test Report
                </p>
                <h2 className="text-xl font-black text-slate-900">
                  {(Array.isArray(printAttempt.mock_tests)
                    ? printAttempt.mock_tests[0]?.title
                    : printAttempt.mock_tests?.title) || "IELTS Mock Test"}
                </h2>
                <p className="text-xs text-slate-500">
                  Candidate: {profile.full_name} • Report ID: {printAttempt.id.slice(0, 8)} •{" "}
                  {new Date(printAttempt.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase text-slate-500">Overall Band</p>
                <p className="text-4xl font-black text-rose-600">
                  {printAttempt.overall_band ?? "—"}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-3 text-center">
              {[
                { label: "Listening", val: printAttempt.listening_band },
                { label: "Reading", val: printAttempt.reading_band },
                { label: "Writing", val: printAttempt.writing_band },
                { label: "Speaking", val: printAttempt.speaking_band },
              ].map((m, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 font-bold">{m.label}</p>
                  <p className="text-2xl font-black text-slate-900">{m.val ?? "—"}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 italic">
              Score Status: Estimated / AI-assisted Mock Test Result (Not an Official IELTS Certificate).
            </p>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div className="space-y-6 print:hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { icon: BookOpen, label: "Mock Credits Remaining", value: String(profile.mock_credits ?? 0), color: "text-blue-600 bg-blue-50" },
                { icon: FileCheck, label: "Evaluation Credits", value: String(profile.evaluation_credits ?? 0), color: "text-emerald-600 bg-emerald-50" },
                { icon: Clock, label: "Tests Attempted", value: String(attempts.length), color: "text-purple-600 bg-purple-50" },
                { icon: Award, label: "Target Band", value: String(profile.target_band ?? "7.0"), color: "text-amber-600 bg-amber-50" },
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

            {/* Band Progress Analytics */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-black text-slate-900">Your Progress Analytics</h2>
              {attempts.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Complete your first mock test to see band score analytics here.
                </p>
              ) : (
                <div className="space-y-3">
                  {attempts.slice(0, 5).map((a) => {
                    const title =
                      (Array.isArray(a.mock_tests) ? a.mock_tests[0]?.title : a.mock_tests?.title) ||
                      `Attempt #${a.id.slice(0, 6)}`;
                    const band = Number(a.overall_band || 5.0);
                    const pct = Math.min(100, Math.round((band / 9) * 100));
                    return (
                      <div key={a.id} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">{title}</span>
                          <span className="text-rose-600">Band {a.overall_band ?? "Pending"}</span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-rose-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* RESULTS & PDF TAB */}
        {tab === "results" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 print:hidden">
            <h2 className="text-lg font-black text-slate-900">Mock Test Results &amp; PDF Reports</h2>
            {attempts.length === 0 ? (
              <p className="text-sm text-slate-500">No mock test attempts recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {attempts.map((a) => {
                  const title =
                    (Array.isArray(a.mock_tests) ? a.mock_tests[0]?.title : a.mock_tests?.title) ||
                    `Attempt #${a.id.slice(0, 8)}`;
                  return (
                    <div key={a.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-bold text-slate-900">{title}</p>
                        <p className="text-xs text-slate-500">
                          L: {a.listening_band ?? "—"} • R: {a.reading_band ?? "—"} • W: {a.writing_band ?? "—"} • S:{" "}
                          {a.speaking_band ?? "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-rose-600 px-3 py-1 rounded-full bg-rose-50 text-xs">
                          Overall: {a.overall_band ?? "Pending"}
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePrintReport(a)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>PDF Report</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* EVALUATIONS TAB */}
        {tab === "evaluations" && (
          <div className="space-y-6 print:hidden">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-lg font-black text-slate-900">Writing &amp; Speaking Evaluations</h2>
              {evaluations.length === 0 ? (
                <p className="text-sm text-slate-500">No Writing or Speaking evaluations submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {evaluations.map((ev) => (
                    <div key={ev.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold capitalize text-slate-900">{ev.module} Evaluation</span>
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${
                            ev.status === "completed"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {ev.status} {ev.overall_band ? `• Band ${ev.overall_band}` : ""}
                        </span>
                      </div>
                      {ev.feedback && <p className="text-xs text-slate-700">{ev.feedback}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h3 className="text-base font-black text-slate-900">
                Schedule Live Instructor-Led Speaking Session
              </h3>
              <p className="text-xs text-slate-500">
                Request a 1-on-1 live Speaking mock interview with an IELTS ESSENCE instructor.
              </p>
              <form onSubmit={handleBookSpeaking} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  required
                  value={speakSlot}
                  onChange={(e) => setSpeakSlot(e.target.value)}
                  placeholder="Preferred Date & Time (e.g. Friday 7:00 PM BDT)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={bookingSpeak}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {bookingSpeak ? "Booking..." : "Request Session"}
                </button>
              </form>
              {speakMsg && <p className="text-xs font-bold text-emerald-700">{speakMsg}</p>}
            </div>
          </div>
        )}

        {/* PAYMENTS TAB */}
        {tab === "payments" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">Payment &amp; Subscription History</h2>
              <Link
                href="/mock-tests"
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Buy Credits →
              </Link>
            </div>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-500">No transactions submitted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const plan = Array.isArray(tx.plans) ? tx.plans[0] : tx.plans;
                  return (
                    <div key={tx.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-bold text-slate-900">{plan?.name || "Mock Pack"}</p>
                        <p className="text-xs text-slate-500 uppercase">
                          {tx.provider} • TrxID: {tx.trx_id} • ৳{tx.amount_bdt}
                        </p>
                      </div>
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
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* PROFILE SETTINGS TAB */}
        {tab === "profile" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg space-y-4 print:hidden">
            <h2 className="text-lg font-black text-slate-900">Profile Settings</h2>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Target IELTS Band</label>
                <input
                  type="number"
                  step="0.5"
                  min="4"
                  max="9"
                  value={editTarget}
                  onChange={(e) => setEditTarget(Number(e.target.value) || 7.0)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              {profileMsg && <p className="text-xs font-bold text-emerald-700">{profileMsg}</p>}
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
