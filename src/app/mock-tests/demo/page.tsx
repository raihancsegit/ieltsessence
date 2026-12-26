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
  Volume2,
} from "lucide-react";

type ModuleKey = "listening" | "reading" | "writing" | "speaking";

const MODULE_ORDER: { key: ModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "listening", label: "Listening", icon: Headphones },
  { key: "reading", label: "Reading", icon: BookOpen },
  { key: "writing", label: "Writing", icon: PenTool },
  { key: "speaking", label: "Speaking", icon: Mic },
];

export default function InteractiveMockTestDemoPage() {
  const [activeModule, setActiveModule] = useState<ModuleKey>("listening");
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [lastSaved, setLastSaved] = useState("Just now");

  // Listening state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioProgress, setAudioProgress] = useState(18);
  const [l1, setL1] = useState("");
  const [l2, setL2] = useState("");
  const [l3, setL3] = useState("");

  // Reading state
  const [r1, setR1] = useState("");
  const [r2, setR2] = useState("");
  const [r3, setR3] = useState("");

  // Writing state
  const [writingTab, setWritingTab] = useState<"task1" | "task2">("task1");
  const [w1, setW1] = useState("");
  const [w2, setW2] = useState("");

  // Speaking state
  const [speakingPart, setSpeakingPart] = useState<1 | 2 | 3>(1);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedParts, setRecordedParts] = useState<Record<number, number>>({});
  const speechSynthRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Countdown timer
  useEffect(() => {
    if (isSubmitted) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isSubmitted]);

  // Listening audio simulation
  useEffect(() => {
    if (!isPlayingAudio) return;
    const iv = setInterval(() => {
      setAudioProgress((prev) => {
        if (prev >= 100) {
          setIsPlayingAudio(false);
          return 100;
        }
        return prev + 2;
      });
    }, 500);
    return () => clearInterval(iv);
  }, [isPlayingAudio]);

  // Speaking recorder simulation
  useEffect(() => {
    if (!isRecording) return;
    const iv = setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(iv);
  }, [isRecording]);

  // Auto-save timestamp update
  useEffect(() => {
    setLastSaved(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  }, [l1, l2, l3, r1, r2, r3, w1, w2, recordedParts]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const countWords = (text: string) => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  };

  const toggleFlag = (id: string) => {
    setFlagged((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAudioPlayback = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (isPlayingAudio) {
        window.speechSynthesis.cancel();
        setIsPlayingAudio(false);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        "Welcome to the IELTS Essence Listening Demo. Good morning, Northbridge Library. For student membership, please remember the library opens at 8:30 AM on weekdays, and the study rooms are located on the second floor. Please note that the annual pass fee is 25 dollars."
      );
      utterance.rate = 0.95;
      utterance.onend = () => setIsPlayingAudio(false);
      speechSynthRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }
    setIsPlayingAudio((prev) => !prev);
  };

  const toggleRecording = () => {
    if (isRecording) {
      setRecordedParts((prev) => ({ ...prev, [speakingPart]: Math.max(prev[speakingPart] || 0, recordSeconds) }));
      setIsRecording(false);
      setRecordSeconds(0);
    } else {
      setRecordSeconds(0);
      setIsRecording(true);
    }
  };

  // Scoring calculation for demo preview
  const results = useMemo(() => {
    const listeningCorrect =
      (l1 === "B" ? 1 : 0) +
      (l2.trim().toLowerCase() === "second" || l2.trim().toLowerCase() === "2nd" ? 1 : 0) +
      (l3.trim().replace("$", "") === "25" ? 1 : 0);

    const readingCorrect =
      (r1 === "TRUE" ? 1 : 0) +
      (r2 === "C" ? 1 : 0) +
      (r3.trim().toLowerCase() === "carbon" ? 1 : 0);

    const lBand = [5.0, 6.0, 7.5, 8.5][listeningCorrect];
    const rBand = [5.0, 6.0, 7.5, 8.5][readingCorrect];

    const wWords = countWords(w1) + countWords(w2);
    const wBand = wWords >= 120 ? 7.5 : wWords >= 40 ? 6.5 : wWords > 0 ? 5.5 : 5.0;

    const spokenCount = Object.keys(recordedParts).length;
    const sBand = spokenCount >= 3 ? 7.5 : spokenCount >= 1 ? 6.5 : 5.5;

    const rawOverall = (lBand + rBand + wBand + sBand) / 4;
    const overall = Math.round(rawOverall * 2) / 2;

    return {
      listeningCorrect,
      readingCorrect,
      lBand,
      rBand,
      wBand,
      sBand,
      overall,
    };
  }, [l1, l2, l3, r1, r2, r3, w1, w2, recordedParts]);

  const resetDemo = () => {
    setIsSubmitted(false);
    setActiveModule("listening");
    setSecondsLeft(45 * 60);
    setL1("");
    setL2("");
    setL3("");
    setR1("");
    setR2("");
    setR3("");
    setW1("");
    setW2("");
    setRecordedParts({});
    setFlagged({});
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-slate-950 text-white rounded-3xl p-8 md:p-10 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider">
                  <Award className="w-4 h-4" />
                  Estimated / Mock Test Result
                </span>
                <h1 className="text-3xl font-black mt-3">IELTS Academic Demo Report</h1>
                <p className="text-slate-300 text-sm mt-1">
                  Instant objective marking for Listening & Reading + automated Writing & Speaking preview.
                </p>
              </div>
              <div className="bg-white/10 border border-white/20 rounded-2xl px-6 py-4 text-center">
                <p className="text-xs uppercase tracking-wider text-slate-300 font-bold">Overall Band</p>
                <p className="text-4xl font-black text-amber-400 mt-1">{results.overall.toFixed(1)}</p>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase text-slate-400">Listening</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{results.lBand.toFixed(1)}</p>
              <p className="text-xs text-slate-500 mt-1">{results.listeningCorrect} / 3 correct</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase text-slate-400">Reading</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{results.rBand.toFixed(1)}</p>
              <p className="text-xs text-slate-500 mt-1">{results.readingCorrect} / 3 correct</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase text-slate-400">Writing (Est.)</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{results.wBand.toFixed(1)}</p>
              <p className="text-xs text-slate-500 mt-1">
                {countWords(w1) + countWords(w2)} words written
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase text-slate-400">Speaking (Est.)</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{results.sBand.toFixed(1)}</p>
              <p className="text-xs text-slate-500 mt-1">
                {Object.keys(recordedParts).length} / 3 parts recorded
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">Answer Key & Sample Criterion Feedback</h2>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="font-bold text-slate-900">Listening Answers</p>
                <p className="text-slate-600">Q1: 8:30 AM (Option B) — Your answer: <span className="font-bold">{l1 || "—"}</span></p>
                <p className="text-slate-600">Q2: second / 2nd — Your answer: <span className="font-bold">{l2 || "—"}</span></p>
                <p className="text-slate-600">Q3: 25 — Your answer: <span className="font-bold">{l3 || "—"}</span></p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="font-bold text-slate-900">Reading Answers</p>
                <p className="text-slate-600">Q1: TRUE — Your answer: <span className="font-bold">{r1 || "—"}</span></p>
                <p className="text-slate-600">Q2: Option C — Your answer: <span className="font-bold">{r2 || "—"}</span></p>
                <p className="text-slate-600">Q3: carbon — Your answer: <span className="font-bold">{r3 || "—"}</span></p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={resetDemo}
              className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Retake Interactive Demo
            </button>
            <div className="flex gap-3">
              <Link
                href="/mock-tests"
                className="px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold"
              >
                Back to Catalog
              </Link>
              <Link
                href="/login"
                className="px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <span>Login for Full Exam & Instructor Evaluation</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Sticky Exam Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/mock-tests"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
              title="Exit Demo"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Interactive 4-Module Demo
              </p>
              <h1 className="text-sm md:text-base font-extrabold">
                Cambridge 19 • Academic Mock Test 01 (Preview)
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
              <Save className="w-3.5 h-3.5" />
              <span>Auto-saved {lastSaved}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm font-mono font-bold bg-white/10 border border-white/15 px-3 py-1.5 rounded-lg">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>{formatTime(secondsLeft)}</span>
            </div>
            <button
              onClick={() => setIsSubmitted(true)}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs md:text-sm font-bold transition-colors"
            >
              Submit & View Result
            </button>
          </div>
        </div>

        {/* Module Switcher Tabs */}
        <div className="max-w-7xl mx-auto mt-3 flex flex-wrap gap-2">
          {MODULE_ORDER.map(({ key, label, icon: Icon }) => {
            const active = activeModule === key;
            return (
              <button
                key={key}
                onClick={() => setActiveModule(key)}
                className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                  active
                    ? "bg-amber-400 text-slate-950"
                    : "bg-white/10 text-slate-200 hover:bg-white/20"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
        {activeModule === "listening" && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                    Part 1 • Audio Track
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Northbridge Library Membership Enquiry
                  </h2>
                </div>
                <button
                  onClick={toggleAudioPlayback}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-2"
                >
                  {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlayingAudio ? "Pause Audio" : "Play Sample Audio"}</span>
                </button>
              </div>
              <div className="flex items-center gap-3">
                <Volume2 className="w-4 h-4 text-slate-500" />
                <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-600 transition-all duration-300"
                    style={{ width: `${audioProgress}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-slate-500">{audioProgress}%</span>
              </div>
              <p className="text-xs text-slate-500">
                Tip: Click &ldquo;Play Sample Audio&rdquo; to hear the spoken prompt via browser speech synthesis, or read the cue: weekday opening 8:30 AM, study rooms on second floor, annual pass $25.
              </p>
            </div>

            <div className="grid gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-900">1. When does Northbridge Library open on weekdays?</p>
                  <button
                    onClick={() => toggleFlag("l1")}
                    className={`text-xs font-bold inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${
                      flagged.l1 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Flag
                  </button>
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  {[
                    { val: "A", text: "A. 8:00 AM" },
                    { val: "B", text: "B. 8:30 AM" },
                    { val: "C", text: "C. 9:00 AM" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      onClick={() => setL1(opt.val)}
                      className={`p-3 rounded-xl border text-left text-sm font-semibold transition-colors ${
                        l1 === opt.val
                          ? "border-rose-600 bg-rose-50 text-rose-800"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      {opt.text}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
                <label className="block font-bold text-slate-900">
                  2. Which floor are the quiet study rooms located on? (ONE WORD)
                </label>
                <input
                  type="text"
                  value={l2}
                  onChange={(e) => setL2(e.target.value)}
                  placeholder="Type your answer (e.g., second)"
                  className="w-full max-w-md px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
                <label className="block font-bold text-slate-900">
                  3. How much does the annual student pass cost in dollars? (NUMBER ONLY)
                </label>
                <input
                  type="text"
                  value={l3}
                  onChange={(e) => setL3(e.target.value)}
                  placeholder="Type number (e.g., 25)"
                  className="w-full max-w-md px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>
          </div>
        )}

        {activeModule === "reading" && (
          <div className="grid lg:grid-cols-2 gap-5">
            {/* Left Split-Screen Passage */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm lg:max-h-[70vh] lg:overflow-y-auto space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                Academic Reading Passage 1
              </span>
              <h2 className="text-xl font-black text-slate-900">
                Urban Micro-Forests and City Cooling
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                Over the past decade, urban planners have increasingly turned to Miyawaki micro-forests—dense, fast-growing native woodlands planted on plots as small as a tennis court. Unlike conventional city parks that space trees widely across manicured lawns, micro-forests mimic natural ecological succession by planting three to five saplings per square meter.
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">
                Field studies conducted across Rotterdam and Tokyo show that within three years, these compact ecosystems can reduce local ambient summer temperatures by up to 2.4 degrees Celsius compared with adjacent asphalt streets. Because native species compete upward for sunlight, canopy closure occurs roughly ten times faster than in standard municipal plantings.
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">
                In addition to cooling, the layered root systems significantly improve stormwater absorption and capture atmospheric carbon more efficiently per square meter than sparse ornamental greenery.
              </p>
            </div>

            {/* Right Split-Screen Questions */}
            <div className="space-y-4 lg:max-h-[70vh] lg:overflow-y-auto">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <p className="font-bold text-slate-900 text-sm">
                  1. TRUE / FALSE / NOT GIVEN: Miyawaki micro-forests plant saplings closer together than conventional parks.
                </p>
                <div className="flex flex-wrap gap-2">
                  {["TRUE", "FALSE", "NOT GIVEN"].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setR1(opt)}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                        r1 === opt
                          ? "border-rose-600 bg-rose-50 text-rose-800"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <p className="font-bold text-slate-900 text-sm">
                  2. Multiple Choice: How much faster does canopy closure occur in micro-forests?
                </p>
                <div className="space-y-2">
                  {[
                    { val: "A", text: "A. Two times faster" },
                    { val: "B", text: "B. Five times faster" },
                    { val: "C", text: "C. Ten times faster" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      onClick={() => setR2(opt.val)}
                      className={`w-full p-3 rounded-xl border text-left text-sm font-semibold ${
                        r2 === opt.val
                          ? "border-rose-600 bg-rose-50 text-rose-800"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      {opt.text}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
                <label className="block font-bold text-slate-900 text-sm">
                  3. Sentence Completion: Layered root systems help capture atmospheric ______ more efficiently. (ONE WORD)
                </label>
                <input
                  type="text"
                  value={r3}
                  onChange={(e) => setR3(e.target.value)}
                  placeholder="Type one word from the passage"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>
          </div>
        )}

        {activeModule === "writing" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                onClick={() => setWritingTab("task1")}
                className={`px-4 py-2 rounded-xl text-sm font-bold ${
                  writingTab === "task1"
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-700"
                }`}
              >
                Writing Task 1 (Min 150 words)
              </button>
              <button
                onClick={() => setWritingTab("task2")}
                className={`px-4 py-2 rounded-xl text-sm font-bold ${
                  writingTab === "task2"
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-700"
                }`}
              >
                Writing Task 2 (Min 250 words)
              </button>
            </div>

            {writingTab === "task1" ? (
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                  <h2 className="text-lg font-extrabold text-slate-900">Academic Writing Task 1</h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    The summary data below shows the percentage of households using solar electricity in three cities between 2015 and 2025:
                  </p>
                  <ul className="text-sm text-slate-600 list-disc pl-5 space-y-1">
                    <li>City A: 12% (2015) → 28% (2020) → 49% (2025)</li>
                    <li>City B: 8% (2015) → 19% (2020) → 35% (2025)</li>
                    <li>City C: 20% (2015) → 34% (2020) → 61% (2025)</li>
                  </ul>
                  <p className="text-xs text-slate-500">
                    Summarize the information by selecting and reporting the main features, and make comparisons where relevant.
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase text-slate-500">Task 1 Response</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                      Word Count: {countWords(w1)} / 150+
                    </span>
                  </div>
                  <textarea
                    rows={11}
                    value={w1}
                    onChange={(e) => setW1(e.target.value)}
                    placeholder="Write your Task 1 report here..."
                    className="w-full flex-1 p-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>
            ) : (
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                  <h2 className="text-lg font-extrabold text-slate-900">Academic Writing Task 2</h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    Some people believe that governments should invest more money in public libraries, while others argue that digital learning resources make physical libraries unnecessary.
                  </p>
                  <p className="text-sm font-semibold text-slate-800">
                    Discuss both views and give your own opinion.
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase text-slate-500">Task 2 Essay</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                      Word Count: {countWords(w2)} / 250+
                    </span>
                  </div>
                  <textarea
                    rows={11}
                    value={w2}
                    onChange={(e) => setW2(e.target.value)}
                    placeholder="Write your Task 2 essay here..."
                    className="w-full flex-1 p-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeModule === "speaking" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                  Speaking Simulator
                </span>
                <h2 className="text-xl font-black text-slate-900">
                  IELTS Speaking Parts 1, 2 & 3
                </h2>
              </div>
              <div className="flex gap-2">
                {([1, 2, 3] as const).map((part) => (
                  <button
                    key={part}
                    onClick={() => {
                      setIsRecording(false);
                      setSpeakingPart(part);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                      speakingPart === part
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <span>Part {part}</span>
                    {recordedParts[part] ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : null}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              {speakingPart === 1 && (
                <>
                  <p className="text-xs font-bold uppercase text-slate-400">Part 1 • Interview</p>
                  <p className="font-bold text-slate-900">
                    Do you prefer studying early in the morning or late at night? Why?
                  </p>
                </>
              )}
              {speakingPart === 2 && (
                <>
                  <p className="text-xs font-bold uppercase text-slate-400">Part 2 • Cue Card (1 min prep, 2 min speak)</p>
                  <p className="font-bold text-slate-900">
                    Describe a skill you learned outside of school that helped you in daily life.
                  </p>
                  <ul className="text-sm text-slate-600 list-disc pl-5">
                    <li>What the skill was</li>
                    <li>How you learned it</li>
                    <li>How it helped you</li>
                  </ul>
                </>
              )}
              {speakingPart === 3 && (
                <>
                  <p className="text-xs font-bold uppercase text-slate-400">Part 3 • Discussion</p>
                  <p className="font-bold text-slate-900">
                    How has online education changed the way young adults prepare for careers?
                  </p>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <button
                onClick={toggleRecording}
                className={`px-6 py-3 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                  isRecording
                    ? "bg-rose-600 hover:bg-rose-700 text-white"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>
                  {isRecording
                    ? `Stop Recording (${formatTime(recordSeconds)})`
                    : `Start Recording Part ${speakingPart}`}
                </span>
              </button>

              {recordedParts[speakingPart] ? (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                  Saved recording ({recordedParts[speakingPart]}s)
                </span>
              ) : (
                <span className="text-xs text-slate-500">
                  Record at least one part to include Speaking in your estimated Band Score.
                </span>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
