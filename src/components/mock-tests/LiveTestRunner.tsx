"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  Headphones,
  Mic,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Save,
} from "lucide-react";

export interface LiveQuestion {
  id: string;
  section_id: string;
  question_number: number;
  question_type: string;
  prompt: string;
  options: string[];
  answer_key: string[];
  explanation: string;
}

export interface LiveSection {
  id: string;
  module: "listening" | "reading" | "writing" | "speaking";
  section_number: number;
  title: string;
  instructions: string;
  passage_or_prompt: string;
  audio_url: string;
  recommended_words: number | null;
  questions: LiveQuestion[];
}

export interface LiveTestData {
  id: string;
  title: string;
  track: string;
  mode: string;
  is_free?: boolean;
  allow_audio_replay?: boolean;
  duration_minutes: number;
  sections: LiveSection[];
}

const MODULE_META = [
  { key: "listening" as const, label: "Listening", icon: Headphones },
  { key: "reading" as const, label: "Reading", icon: BookOpen },
  { key: "writing" as const, label: "Writing", icon: PenTool },
  { key: "speaking" as const, label: "Speaking", icon: Mic },
];

export default function LiveTestRunner({ test }: { test: LiveTestData }) {
  const availableModules = useMemo(() => {
    const present = new Set(test.sections.map((s) => s.module));
    const filtered = MODULE_META.filter((m) => present.has(m.key));
    return filtered.length > 0 ? filtered : MODULE_META;
  }, [test.sections]);

  const [activeModule, setActiveModule] = useState<"listening" | "reading" | "writing" | "speaking">(
    availableModules[0].key
  );
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [creditError, setCreditError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState((test.duration_minutes || 60) * 60);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [writingResponses, setWritingResponses] = useState<Record<string, string>>({});
  const [speakingRecorded, setSpeakingRecorded] = useState<Record<string, string | boolean>>({});
  const [isRecordingId, setIsRecordingId] = useState<string | null>(null);
  const [uploadingSpeakId, setUploadingSpeakId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [endedAudioIds, setEndedAudioIds] = useState<Record<string, boolean>>({});
  const [saveStatus, setSaveStatus] = useState("Ready");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [serverSummary, setServerSummary] = useState<{
    lCorrect?: number;
    lTotal?: number;
    rCorrect?: number;
    rTotal?: number;
    lBand?: number | null;
    rBand?: number | null;
    overallBand?: number | null;
  } | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Start or resume server attempt if logged in
  useEffect(() => {
    let active = true;
    const initAttempt = async () => {
      try {
        const res = await fetch("/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ test_id: test.id }),
        });
        const data = await res.json();
        if (!active) return;
        if (res.status === 402) {
          setCreditError(data.error || "Insufficient Mock Credits");
          return;
        }
        if (res.ok && data.attempt) {
          setAttemptId(data.attempt.id);
          if (data.attempt.server_deadline_at) {
            const diff = Math.max(
              0,
              Math.floor((new Date(data.attempt.server_deadline_at).getTime() - Date.now()) / 1000)
            );
            setSecondsLeft(diff);
          }
          if (data.attempt.answers && typeof data.attempt.answers === "object") {
            const savedAns = { ...data.attempt.answers };
            if (savedAns.writing_responses) {
              setWritingResponses(savedAns.writing_responses);
              delete savedAns.writing_responses;
            }
            setAnswers(savedAns);
          }
          if (Array.isArray(data.attempt.flagged_questions)) {
            const fObj: Record<string, boolean> = {};
            data.attempt.flagged_questions.forEach((id: string) => {
              fObj[id] = true;
            });
            setFlagged(fObj);
          }
        }
      } catch {
        // Unauthenticated preview fallback for free tests
      }
    };
    initAttempt();
    return () => {
      active = false;
    };
  }, [test.id]);

  // Debounced auto-save
  useEffect(() => {
    if (!attemptId || isSubmitted) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveStatus("Saving...");
    saveTimerRef.current = setTimeout(async () => {
      try {
        const flaggedArr = Object.keys(flagged).filter((k) => flagged[k]);
        const res = await fetch("/api/attempts", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attempt_id: attemptId,
            answers: { ...answers, writing_responses: writingResponses },
            flagged_questions: flaggedArr,
          }),
        });
        if (res.ok) setSaveStatus("Auto-saved");
      } catch {
        setSaveStatus("Offline (local)");
      }
    }, 900);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [attemptId, answers, flagged, writingResponses, isSubmitted]);

  const toggleSpeakingRecording = async (sectionId: string) => {
    if (isRecordingId === sectionId) {
      mediaRecorderRef.current?.stop();
      setIsRecordingId(null);
      return;
    }

    try {
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
          setUploadingSpeakId(sectionId);
          try {
            const fd = new FormData();
            fd.append("file", blob, `speaking-${sectionId}.webm`);
            const res = await fetch("/api/speaking-upload", { method: "POST", body: fd });
            const data = await res.json();
            if (res.ok && data.url) {
              setSpeakingRecorded((prev) => ({ ...prev, [sectionId]: data.url }));
            } else {
              setSpeakingRecorded((prev) => ({ ...prev, [sectionId]: true }));
            }
          } catch {
            setSpeakingRecorded((prev) => ({ ...prev, [sectionId]: true }));
          } finally {
            setUploadingSpeakId(null);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setIsRecordingId(sectionId);
      } else {
        setSpeakingRecorded((prev) => ({ ...prev, [sectionId]: true }));
      }
    } catch {
      setSpeakingRecorded((prev) => ({ ...prev, [sectionId]: true }));
    }
  };

  const handleHighlightSelection = () => {
    if (typeof window === "undefined") return;
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length >= 3 && !highlights.includes(sel)) {
      setHighlights((prev) => [...prev, sel]);
    }
  };

  const renderHighlightedText = (text: string) => {
    if (highlights.length === 0) return text;
    let result: React.ReactNode[] = [text];
    highlights.forEach((phrase, hIdx) => {
      const next: React.ReactNode[] = [];
      result.forEach((part, pIdx) => {
        if (typeof part !== "string") {
          next.push(part);
          return;
        }
        const pieces = part.split(phrase);
        pieces.forEach((piece, i) => {
          next.push(piece);
          if (i < pieces.length - 1) {
            next.push(
              <mark key={`${hIdx}-${pIdx}-${i}`} className="bg-amber-200 px-0.5 rounded-xs">
                {phrase}
              </mark>
            );
          }
        });
      });
      result = next;
    });
    return result;
  };

  const handleSubmitTest = async () => {
    if (isSubmitted || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (attemptId) {
        const res = await fetch("/api/attempts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attempt_id: attemptId,
            answers,
            writing_responses: writingResponses,
            speaking_recorded: speakingRecorded,
          }),
        });
        const data = await res.json();
        if (res.ok && data.summary) {
          setServerSummary(data.summary);
        }
      }
      setIsSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (isSubmitted) return;
    const iv = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1 && attemptId) {
          handleSubmitTest();
          return 0;
        }
        return prev > 0 ? prev - 1 : 0;
      });
    }, 1000);
    return () => clearInterval(iv);
  });

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const countWords = (text: string) => {
    const t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  };

  const moduleSections = test.sections.filter((s) => s.module === activeModule);
  const moduleQuestions = moduleSections.flatMap((s) => s.questions || []);

  const scoreSummary = useMemo(() => {
    if (serverSummary && typeof serverSummary.overallBand === "number") {
      return {
        totalObj: (serverSummary.lTotal || 0) + (serverSummary.rTotal || 0),
        correctObj: (serverSummary.lCorrect || 0) + (serverSummary.rCorrect || 0),
        band: serverSummary.overallBand,
      };
    }
    let totalObj = 0;
    let correctObj = 0;
    test.sections.forEach((sec) => {
      (sec.questions || []).forEach((q) => {
        if (q.answer_key && q.answer_key.length > 0) {
          totalObj += 1;
          const userVal = (answers[q.id] || "").trim().toLowerCase();
          const matched = q.answer_key.some((k) => k.trim().toLowerCase() === userVal);
          if (matched) correctObj += 1;
        }
      });
    });

    const pct = totalObj > 0 ? correctObj / totalObj : 0.65;
    const band = Math.round((5.0 + pct * 4.0) * 2) / 2;
    return { totalObj, correctObj, band };
  }, [test.sections, answers, serverSummary]);

  if (creditError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <h1 className="text-xl font-black text-slate-900">Mock Credits Required</h1>
          <p className="text-sm text-slate-600">{creditError}</p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/mock-tests"
              className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
            >
              Activate a Plan →
            </Link>
            <Link
              href="/mock-tests/demo"
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              Try Free Demo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (test.sections.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <h1 className="text-2xl font-black text-slate-900">{test.title}</h1>
          <p className="text-sm text-slate-600">
            No sections or questions have been added to this mock test yet. An administrator or instructor can add passages, audio, and questions from{" "}
            <span className="font-bold text-slate-900">/admin → Manage Content</span>.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/mock-tests/demo"
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              Try 4-Module Interactive Demo
            </Link>
            <Link
              href="/mock-tests"
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
            >
              Back to Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-slate-950 text-white rounded-3xl p-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase">
                <Award className="w-4 h-4" />
                Estimated / Mock Test Result
              </span>
              <h1 className="text-2xl font-black !text-white mt-2">{test.title}</h1>
            </div>
            <div className="bg-white/10 border border-white/20 rounded-2xl px-6 py-3 text-center">
              <p className="text-xs text-slate-300 font-bold uppercase">Estimated Band</p>
              <p className="text-4xl font-black text-amber-400">{scoreSummary.band.toFixed(1)}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-black text-slate-900">Objective Score &amp; Answer Key Review</h2>
            <p className="text-sm text-slate-600">
              Correct Answers: <span className="font-bold text-slate-900">{scoreSummary.correctObj}</span> /{" "}
              {scoreSummary.totalObj}
            </p>
            {Object.keys(writingResponses).length > 0 && (
              <p className="text-xs text-purple-700 font-bold">
                Your Writing response received an AI-assisted estimate and was sent to the Instructor Evaluation Queue.
              </p>
            )}
            <div className="space-y-2 pt-2">
              {test.sections
                .filter((s) => s.module === "listening" || s.module === "reading")
                .flatMap((s) => s.questions || [])
                .map((q) => {
                  const userVal = (answers[q.id] || "").trim();
                  const isRight =
                    q.answer_key &&
                    q.answer_key.some((k) => k.trim().toLowerCase() === userVal.toLowerCase());
                  return (
                    <div
                      key={q.id}
                      className={`p-3 rounded-xl border text-xs ${
                        isRight
                          ? "bg-emerald-50/70 border-emerald-200"
                          : "bg-rose-50/70 border-rose-200"
                      }`}
                    >
                      <p className="font-bold text-slate-900">
                        {isRight ? "✅" : "❌"} Q{q.question_number}. {q.prompt}
                      </p>
                      <p className="text-slate-700 mt-1">
                        Your Answer: <span className="font-bold">{userVal || "—"}</span> • Correct:{" "}
                        <span className="font-bold text-emerald-800">
                          {q.answer_key?.join(" / ") || "—"}
                        </span>
                      </p>
                      {q.explanation && (
                        <p className="text-slate-600 mt-1 italic">Explanation: {q.explanation}</p>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-between">
            <button
              type="button"
              onClick={() => {
                setIsSubmitted(false);
                setAnswers({});
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Retake Test
            </button>
            <Link
              href="/dashboard"
              className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>View in Student Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/mock-tests" className="p-2 rounded-lg bg-white/10 hover:bg-white/20">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-bold uppercase text-amber-400">
                {test.track} • {test.mode}
              </p>
              <h1 className="text-sm md:text-base font-extrabold !text-white">{test.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
              <Save className="w-3.5 h-3.5" />
              <span>{saveStatus}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm font-mono font-bold bg-white/10 px-3 py-1.5 rounded-lg">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>{formatTime(secondsLeft)}</span>
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmitTest}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs md:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? "Submitting..." : "Submit Test"}
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-3 flex flex-wrap gap-2">
          {availableModules.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveModule(key)}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
                activeModule === key
                  ? "bg-amber-400 text-slate-950"
                  : "bg-white/10 text-slate-200 hover:bg-white/20"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* Question Navigator Palette */}
        {moduleQuestions.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 mr-2">Question Navigator:</span>
            {moduleQuestions.map((q) => {
              const isAns = Boolean((answers[q.id] || "").trim());
              const isFlag = Boolean(flagged[q.id]);
              return (
                <span
                  key={q.id}
                  className={`w-8 h-8 rounded-lg text-xs font-bold inline-flex items-center justify-center border ${
                    isFlag
                      ? "bg-amber-100 border-amber-400 text-amber-900"
                      : isAns
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  {q.question_number}
                </span>
              );
            })}
          </div>
        )}

        {moduleSections.map((sec) => (
          <div key={sec.id} className="space-y-4">
            {sec.module === "writing" ? (
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                  <h2 className="text-lg font-black text-slate-900">{sec.title}</h2>
                  {sec.instructions && <p className="text-xs text-slate-500">{sec.instructions}</p>}
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {sec.passage_or_prompt}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase text-slate-500">Your Response</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                      Words: {countWords(writingResponses[sec.id] || "")}
                      {sec.recommended_words ? ` / ${sec.recommended_words}+` : ""}
                    </span>
                  </div>
                  <textarea
                    rows={11}
                    value={writingResponses[sec.id] || ""}
                    onChange={(e) =>
                      setWritingResponses((prev) => ({ ...prev, [sec.id]: e.target.value }))
                    }
                    placeholder="Write your response here..."
                    className="w-full flex-1 p-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>
            ) : sec.module === "speaking" ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-lg font-black text-slate-900">{sec.title}</h2>
                <p className="text-sm text-slate-700 whitespace-pre-line">{sec.passage_or_prompt}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={uploadingSpeakId === sec.id}
                    onClick={() => toggleSpeakingRecording(sec.id)}
                    className={`px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
                      isRecordingId === sec.id ? "bg-rose-600 text-white" : "bg-slate-900 text-white"
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                    <span>
                      {uploadingSpeakId === sec.id
                        ? "Uploading Audio..."
                        : isRecordingId === sec.id
                        ? "Stop & Save Recording"
                        : "Record Microphone Response"}
                    </span>
                  </button>
                  {typeof speakingRecorded[sec.id] === "string" && (
                    <audio controls src={speakingRecorded[sec.id] as string} className="h-9" />
                  )}
                  {speakingRecorded[sec.id] === true && (
                    <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Recorded
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className={sec.module === "reading" && sec.passage_or_prompt ? "grid lg:grid-cols-2 gap-5" : "space-y-4"}>
                {(sec.passage_or_prompt || sec.audio_url) && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 lg:max-h-[70vh] lg:overflow-y-auto">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-black text-slate-900">{sec.title}</h2>
                      {sec.module === "reading" && (
                        <button
                          type="button"
                          onClick={handleHighlightSelection}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                        >
                          Highlight Selected Text
                        </button>
                      )}
                    </div>
                    {sec.instructions && <p className="text-xs text-slate-500">{sec.instructions}</p>}
                    {sec.audio_url && (
                      <div className="pt-2">
                        {!test.allow_audio_replay && endedAudioIds[sec.id] ? (
                          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                            Audio completed (Official 1-play policy enabled for this test).
                          </div>
                        ) : (
                          <audio
                            controls
                            src={sec.audio_url}
                            onEnded={() =>
                              setEndedAudioIds((prev) => ({ ...prev, [sec.id]: true }))
                            }
                            className="w-full"
                          />
                        )}
                      </div>
                    )}
                    {!sec.audio_url && sec.module === "listening" && (
                      <button
                        type="button"
                        onClick={() => setPlayingAudioId(playingAudioId === sec.id ? null : sec.id)}
                        className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        {playingAudioId === sec.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        <span>{playingAudioId === sec.id ? "Pause Audio" : "Play Audio Prompt"}</span>
                      </button>
                    )}
                    {sec.passage_or_prompt && (
                      <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                        {sec.module === "reading"
                          ? renderHighlightedText(sec.passage_or_prompt)
                          : sec.passage_or_prompt}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-4">
                  {(sec.questions || []).map((q) => (
                    <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-slate-900 text-sm">
                          {q.question_number}. {q.prompt}
                        </p>
                        <button
                          type="button"
                          onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                          className={`text-xs font-bold inline-flex items-center gap-1 px-2.5 py-1 rounded-lg shrink-0 cursor-pointer ${
                            flagged[q.id] ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <Flag className="w-3 h-3" />
                          Flag
                        </button>
                      </div>
                      {Array.isArray(q.options) && q.options.length > 0 ? (
                        <div className="space-y-2">
                          {q.options.map((opt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                              className={`w-full p-3 rounded-xl border text-left text-sm font-semibold cursor-pointer ${
                                answers[q.id] === opt
                                  ? "border-rose-600 bg-rose-50 text-rose-800"
                                  : "border-slate-200 hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={answers[q.id] || ""}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Type your answer..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </main>
    </div>
  );
}
