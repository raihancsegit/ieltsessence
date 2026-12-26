"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Plus, LogOut, Eye, EyeOff } from "lucide-react";

interface MockTestRow {
  id: string;
  slug: string;
  title: string;
  track: string;
  mode: string;
  is_free: boolean;
  is_published: boolean;
  duration_minutes: number;
}

export default function AdminMockTestsManager({ initialTests }: { initialTests: MockTestRow[] }) {
  const router = useRouter();
  const [tests, setTests] = useState<MockTestRow[]>(initialTests);
  const [title, setTitle] = useState("");
  const [track, setTrack] = useState<"academic" | "general">("academic");
  const [mode, setMode] = useState<"full" | "listening" | "reading" | "writing" | "speaking">("full");
  const [isFree, setIsFree] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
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
      let data: { test?: MockTestRow; error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`Server error (${res.status}): Please check Vercel Supabase Env Vars.`);
      }
      if (!res.ok || !data.test) throw new Error(data.error || `Failed (${res.status})`);
      setTests((prev) => [data.test!, ...prev]);
      setTitle("");
      setMsg("Mock Test created & published in Supabase!");
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error creating test");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (t: MockTestRow) => {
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

  const handleSignOut = async () => {
    const sb = createClient();
    await sb.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Create New Test Form */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
        <h3 className="text-base font-black text-slate-900">Create &amp; Publish Mock Test</h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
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

      {/* Live Mock Tests Table */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200">
        <h3 className="text-base font-black text-slate-900 mb-4">Live Mock Tests ({tests.length})</h3>
        {tests.length === 0 ? (
          <p className="text-sm text-slate-500">No mock tests found.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {tests.map((t) => (
              <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-bold text-slate-900">{t.title}</p>
                  <p className="text-xs text-slate-500 uppercase">
                    {t.track} • {t.mode} • {t.duration_minutes} mins • {t.is_free ? "Free" : "Paid"}
                  </p>
                </div>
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
