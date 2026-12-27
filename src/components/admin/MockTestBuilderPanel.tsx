"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

export interface MockTestItem {
  id: string;
  slug: string;
  title: string;
  track: string;
  mode: string;
  is_free: boolean;
  is_published: boolean;
  duration_minutes: number;
  settings?: { allow_audio_replay?: boolean; release_answers?: boolean };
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

const TESTS_PER_PAGE = 5;

export default function MockTestBuilderPanel({
  tests,
  setTests,
  allowDeleteTest = false,
}: {
  tests: MockTestItem[];
  setTests: React.Dispatch<React.SetStateAction<MockTestItem[]>>;
  allowDeleteTest?: boolean;
}) {
  const router = useRouter();
  const [testSearch, setTestSearch] = useState("");
  const [testPage, setTestPage] = useState(1);

  // Create Test state
  const [title, setTitle] = useState("");
  const [track, setTrack] = useState<"academic" | "general">("academic");
  const [mode, setMode] = useState<"full" | "listening" | "reading" | "writing" | "speaking">("full");
  const [isFree, setIsFree] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  // Edit Test Metadata state
  const [editMetaTest, setEditMetaTest] = useState<MockTestItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTrack, setEditTrack] = useState<"academic" | "general">("academic");
  const [editMode, setEditMode] = useState<"full" | "listening" | "reading" | "writing" | "speaking">("full");
  const [editDuration, setEditDuration] = useState(165);
  const [editIsFree, setEditIsFree] = useState(true);
  const [editAllowReplay, setEditAllowReplay] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);

  // Content Builder state
  const [editingTest, setEditingTest] = useState<MockTestItem | null>(null);
  const [sections, setSections] = useState<SectionRow[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [contentMsg, setContentMsg] = useState("");

  // New Section form
  const [secModule, setSecModule] = useState<"listening" | "reading" | "writing" | "speaking">("listening");
  const [secTitle, setSecTitle] = useState("");
  const [secInstructions, setSecInstructions] = useState("");
  const [secPassage, setSecPassage] = useState("");
  const [secAudioUrl, setSecAudioUrl] = useState("");
  const [uploadingAudio, setUploadingAudio] = useState(false);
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
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [bulkJson, setBulkJson] = useState("");
  const [importingBulk, setImportingBulk] = useState(false);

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
      const data = rawText ? JSON.parse(rawText) : {};
      if (!res.ok || !data.test) throw new Error(data.error || `Failed (${res.status})`);
      setTests((prev) => [data.test, ...prev]);
      setTitle("");
      setTestPage(1);
      setMsg("Mock Test created! Click 'Manage Content' below to upload audio, passages & questions.");
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error creating test");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (t: MockTestItem) => {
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

  const handleDeleteTest = async (t: MockTestItem) => {
    if (!confirm(`Delete mock test "${t.title}" and all its sections/questions?`)) return;
    const res = await fetch(`/api/admin/mock-tests?id=${t.id}`, { method: "DELETE" });
    if (res.ok) {
      setTests((prev) => prev.filter((row) => row.id !== t.id));
      router.refresh();
    }
  };

  const handleDuplicateTest = async (t: MockTestItem) => {
    setDuplicatingId(t.id);
    setMsg("");
    try {
      const res = await fetch("/api/admin/mock-tests/duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test_id: t.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.test) throw new Error(data.error || "Failed to duplicate test");
      setTests((prev) => [data.test, ...prev]);
      setMsg(`Duplicated "${t.title}" with all sections & questions!`);
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error duplicating test");
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleBulkImport = async () => {
    if (!editingTest || !qSectionId || !bulkJson.trim()) return;
    setImportingBulk(true);
    setContentMsg("");
    try {
      const arr = JSON.parse(bulkJson);
      if (!Array.isArray(arr)) throw new Error("JSON must be an array of questions");
      let count = 0;
      for (const item of arr) {
        const res = await fetch(`/api/admin/mock-tests/${editingTest.id}/sections`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create_question",
            section_id: qSectionId,
            question_number: Number(item.question_number) || count + 1,
            question_type: item.question_type || "mcq",
            prompt: item.prompt || "",
            options: Array.isArray(item.options) ? item.options : [],
            answer_key: String(item.answer_key || ""),
            explanation: String(item.explanation || ""),
            sort_order: Number(item.question_number) || count + 1,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.question) {
            setSections((prev) =>
              prev.map((sec) =>
                sec.id === qSectionId
                  ? { ...sec, questions: [...(sec.questions || []), data.question] }
                  : sec
              )
            );
            count += 1;
          }
        }
      }
      setBulkJson("");
      setContentMsg(`Imported ${count} questions into section!`);
    } catch (err) {
      setContentMsg(err instanceof Error ? err.message : "Invalid JSON format");
    } finally {
      setImportingBulk(false);
    }
  };

  const openEditMeta = (t: MockTestItem) => {
    setEditMetaTest(t);
    setEditTitle(t.title);
    setEditTrack(t.track === "general" ? "general" : "academic");
    setEditMode((t.mode as typeof editMode) || "full");
    setEditDuration(t.duration_minutes || 165);
    setEditIsFree(Boolean(t.is_free));
    setEditAllowReplay(Boolean(t.settings?.allow_audio_replay));
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMetaTest || !editTitle.trim()) return;
    setSavingMeta(true);
    try {
      const res = await fetch("/api/admin/mock-tests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editMetaTest.id,
          title: editTitle,
          track: editTrack,
          mode: editMode,
          duration_minutes: editDuration,
          is_free: editIsFree,
          allow_audio_replay: editAllowReplay,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.test) throw new Error(data.error || "Failed to update mock test");
      setTests((prev) => prev.map((row) => (row.id === editMetaTest.id ? data.test : row)));
      setEditMetaTest(null);
      setMsg(`Updated "${data.test.title}"`);
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error updating mock test");
    } finally {
      setSavingMeta(false);
    }
  };

  const openContentBuilder = async (test: MockTestItem) => {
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

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    setContentMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-audio", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      setSecAudioUrl(data.url);
      setContentMsg("Audio uploaded to Supabase Storage! URL filled automatically.");
    } catch (err) {
      setContentMsg(err instanceof Error ? err.message : "Failed to upload audio");
    } finally {
      setUploadingAudio(false);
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
      setContentMsg("Section added! You can now add questions to it on the right.");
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

  if (editingTest) {
    return (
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
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Editing: {editingTest.title}</span>
            <Link
              href={`/mock-tests/${editingTest.id}`}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Live Exam View</span>
            </Link>
          </div>
        </div>

        {contentMsg && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {contentMsg}
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Add Section Form */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
            <h3 className="text-base font-black text-slate-900">1. Add Module Section / Passage / Audio</h3>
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
                  placeholder="e.g. Listening Part 1 or Reading Passage 1"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {/* Easy Audio Upload + URL */}
              {secModule === "listening" && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Upload Listening Audio (MP3 / WAV / M4A — Easy Direct Upload)
                  </label>
                  <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-dashed border-slate-300 hover:border-rose-500 text-xs font-bold text-slate-700 cursor-pointer">
                    <Upload className="w-4 h-4 text-rose-600" />
                    <span>{uploadingAudio ? "Uploading Audio..." : "Choose Audio File from Computer"}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleAudioFileUpload}
                      disabled={uploadingAudio}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={secAudioUrl}
                    onChange={(e) => setSecAudioUrl(e.target.value)}
                    placeholder="Or paste external MP3 URL (https://...)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Passage / Audio Transcript / Writing Prompt / Speaking Cue Card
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

            {sections.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <label className="block text-xs font-bold text-slate-600">
                  Bulk Import Questions (JSON Array)
                </label>
                <textarea
                  rows={2}
                  value={bulkJson}
                  onChange={(e) => setBulkJson(e.target.value)}
                  placeholder='[{"question_number":1,"question_type":"mcq","prompt":"...","options":["A","B"],"answer_key":"A"}]'
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={importingBulk || !bulkJson.trim()}
                  onClick={handleBulkImport}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {importingBulk ? "Importing..." : "Import JSON Questions"}
                </button>
              </div>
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
                      {sec.audio_url && (
                        <audio controls src={sec.audio_url} className="mt-2 h-8 max-w-xs" />
                      )}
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
    );
  }

  return (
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
                    onClick={() => openEditMeta(t)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    title="Edit Mock Test"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={duplicatingId === t.id}
                    onClick={() => handleDuplicateTest(t)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Duplicate Mock Test"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{duplicatingId === t.id ? "Copying..." : "Duplicate"}</span>
                  </button>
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
                  {allowDeleteTest && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTest(t)}
                      className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Delete Mock Test"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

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

      {/* Edit Mock Test Modal */}
      {editMetaTest && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Edit Mock Test</h3>
              <button
                type="button"
                onClick={() => setEditMetaTest(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMeta} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Test Title</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Track</label>
                  <select
                    value={editTrack}
                    onChange={(e) => setEditTrack(e.target.value as "academic" | "general")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="academic">Academic</option>
                    <option value="general">General</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mode</label>
                  <select
                    value={editMode}
                    onChange={(e) => setEditMode(e.target.value as typeof editMode)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="full">Full 4-Module</option>
                    <option value="listening">Listening</option>
                    <option value="reading">Reading</option>
                    <option value="writing">Writing</option>
                    <option value="speaking">Speaking</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    min={15}
                    max={240}
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value) || 165)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 pt-4 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsFree}
                    onChange={(e) => setEditIsFree(e.target.checked)}
                    className="w-4 h-4"
                  />
                  Free Sample Test
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAllowReplay}
                  onChange={(e) => setEditAllowReplay(e.target.checked)}
                  className="w-4 h-4"
                />
                Allow Listening Audio Replay (Uncheck for 1-play exam rule)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditMetaTest(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMeta}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingMeta ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
