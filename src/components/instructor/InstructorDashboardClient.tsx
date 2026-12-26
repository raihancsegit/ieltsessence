"use client";

import React, { useState } from "react";
import MockTestBuilderPanel, { MockTestItem } from "@/components/admin/MockTestBuilderPanel";
import SignOutButton from "@/components/shared/SignOutButton";
import { CheckCircle2, FileText, Mic, PenTool } from "lucide-react";

interface EvalItem {
  id: string;
  module: string;
  status: string;
  created_at: string;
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

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">
              Instructor Portal • {instructorName}
            </span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">
              Instructor Workspace
            </h1>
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
              <span>Evaluation Queue ({initialEvaluations.length})</span>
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
                    {initialEvaluations.filter((e) => e.module === "writing" && e.status !== "completed").length}
                  </p>
                </div>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
                <Mic className="w-6 h-6 text-rose-600" />
                <div>
                  <p className="text-xs text-slate-500">Speaking Queue</p>
                  <p className="text-xl font-black text-slate-900">
                    {initialEvaluations.filter((e) => e.module === "speaking" && e.status !== "completed").length}
                  </p>
                </div>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                <div>
                  <p className="text-xs text-slate-500">Completed</p>
                  <p className="text-xl font-black text-slate-900">
                    {initialEvaluations.filter((e) => e.status === "completed").length}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-black text-slate-900 mb-3">Assigned Submissions</h2>
              {initialEvaluations.length === 0 ? (
                <p className="text-sm text-slate-500">No submissions in queue yet.</p>
              ) : (
                <div className="space-y-2">
                  {initialEvaluations.map((ev) => (
                    <div key={ev.id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between text-sm">
                      <span className="font-bold capitalize">{ev.module} Submission #{ev.id.slice(0, 8)}</span>
                      <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold uppercase">{ev.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
