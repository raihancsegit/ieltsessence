"use client";

import React, { useState } from "react";
import MockTestBuilderPanel, { MockTestItem } from "@/components/admin/MockTestBuilderPanel";
import SignOutButton from "@/components/shared/SignOutButton";
import { CheckCircle2, FileText, Mic, PenTool, X } from "lucide-react";

interface EvalItem {
  id: string;
  module: string;
  status: string;
  overall_band?: number | null;
  feedback?: string;
  submission_data?: Record<string, unknown>;
  criterion_scores?: Record<string, number>;
  created_at: string;
  profiles?: { full_name?: string; email?: string } | { full_name?: string; email?: string }[];
}

export default function InstructorDashboardClient({
  instructorName,
  initialEvaluations,
  initialTests,
}: {
  instructorName: string;
  initialEvaluations: EvalItem[];
  initialTests: MockTestItem[];
}) {
  const [tab, setTab] = useState<"queue" | "tests">("tests");
  const [tests, setTests] = useState<MockTestItem[]>(initialTests);
  const [evaluations, setEvaluations] = useState<EvalItem[]>(initialEvaluations);
  const [activeEval, setActiveEval] = useState<EvalItem | null>(null);
  const [c1, setC1] = useState(6.5);
  const [c2, setC2] = useState(6.5);
  const [c3, setC3] = useState(6.5);
  const [c4, setC4] = useState(6.5);
  const [feedback, setFeedback] = useState("");
  const [savingEval, setSavingEval] = useState(false);

  const openGradeModal = (ev: EvalItem) => {
    setActiveEval(ev);
    const cs = ev.criterion_scores || {};
    setC1(cs.task_achievement || cs.fluency || 6.5);
    setC2(cs.coherence || cs.lexical || 6.5);
    setC3(cs.lexical || cs.grammar || 6.5);
    setC4(cs.grammar || cs.pronunciation || 6.5);
    setFeedback(ev.feedback || "");
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEval) return;
    setSavingEval(true);
    try {
      const res = await fetch("/api/instructor/evaluations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: activeEval.id, c1, c2, c3, c4, feedback }),
      });
      const data = await res.json();
      if (res.ok && data.evaluation) {
        setEvaluations((prev) =>
          prev.map((row) => (row.id === activeEval.id ? { ...row, ...data.evaluation } : row))
        );
        setActiveEval(null);
      }
    } finally {
      setSavingEval(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">
              Instructor Portal • {instructorName}
            </span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">Instructor Workspace</h1>
            <p className="text-xs text-slate-500 mt-1">
              Upload Mock Tests, Audio &amp; Passages or evaluate student Writing &amp; Speaking submissions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("tests")}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === "tests"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Mock Tests &amp; Upload</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("queue")}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === "queue"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Evaluation Queue ({evaluations.length})</span>
            </button>
            <SignOutButton />
          </div>
        </div>

        {tab === "tests" ? (
          <MockTestBuilderPanel tests={tests} setTests={setTests} />
        ) : (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
                <PenTool className="w-6 h-6 text-amber-600" />
                <div>
                  <p className="text-xs text-slate-500">Writing Queue</p>
                  <p className="text-xl font-black text-slate-900">
                    {evaluations.filter((e) => e.module === "writing" && e.status !== "completed").length}
                  </p>
                </div>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
                <Mic className="w-6 h-6 text-rose-600" />
                <div>
                  <p className="text-xs text-slate-500">Speaking Queue</p>
                  <p className="text-xl font-black text-slate-900">
                    {evaluations.filter((e) => e.module === "speaking" && e.status !== "completed").length}
                  </p>
                </div>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                <div>
                  <p className="text-xs text-slate-500">Completed</p>
                  <p className="text-xl font-black text-slate-900">
                    {evaluations.filter((e) => e.status === "completed").length}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-black text-slate-900 mb-3">Assigned Submissions</h2>
              {evaluations.length === 0 ? (
                <p className="text-sm text-slate-500">No submissions in queue yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {evaluations.map((ev) => {
                    const prof = Array.isArray(ev.profiles) ? ev.profiles[0] : ev.profiles;
                    return (
                      <div key={ev.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-bold text-slate-900 capitalize">
                            {ev.module} Submission • {prof?.full_name || prof?.email || `#${ev.id.slice(0, 8)}`}
                          </p>
                          <p className="text-xs text-slate-500">
                            {ev.overall_band ? `Band: ${ev.overall_band}` : "Awaiting criterion scoring"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${
                              ev.status === "completed"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {ev.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => openGradeModal(ev)}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            {ev.status === "completed" ? "Edit Grade" : "Evaluate →"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Criterion Grading Modal */}
      {activeEval && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 capitalize">
                {activeEval.module} Criterion Evaluation
              </h3>
              <button
                type="button"
                onClick={() => setActiveEval(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeEval.submission_data && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2 max-h-48 overflow-y-auto">
                <p className="font-bold text-slate-700 uppercase">Student Submission:</p>
                {Object.entries(activeEval.submission_data).map(([k, v]) => (
                  <div key={k} className="text-slate-700 whitespace-pre-line">
                    <span className="font-bold">Section {k.slice(0, 6)}: </span>
                    {typeof v === "string" && v.startsWith("http") ? (
                      <audio controls src={v} className="mt-1 w-full h-9" />
                    ) : typeof v === "string" ? (
                      v
                    ) : (
                      JSON.stringify(v)
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveEvaluation} className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: activeEval.module === "writing" ? "Task Achievement" : "Fluency", val: c1, set: setC1 },
                  { label: activeEval.module === "writing" ? "Coherence" : "Lexical Resource", val: c2, set: setC2 },
                  { label: activeEval.module === "writing" ? "Lexical Resource" : "Grammar", val: c3, set: setC3 },
                  { label: activeEval.module === "writing" ? "Grammar" : "Pronunciation", val: c4, set: setC4 },
                ].map((item, idx) => (
                  <div key={idx}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">{item.label}</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="9"
                      value={item.val}
                      onChange={(e) => item.set(Number(e.target.value) || 6.5)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Examiner Written Feedback
                </label>
                <textarea
                  rows={4}
                  required
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Provide detailed strengths, weaknesses, and band-improvement tips..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveEval(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEval}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingEval ? "Saving..." : "Submit Evaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
