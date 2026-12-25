import React from "react";
import Link from "next/link";
import { BookOpen, Headphones, PenTool, Mic, Sparkles, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";

const SAMPLE_PLANS = [
  { slug: "starter-3", name: "Starter", credits: "03", desc: "Mock credits • For beginners", price: "৳990" },
  { slug: "standard-5", name: "Standard", credits: "05", desc: "Mock credits • Regular practice", price: "৳1,490" },
  { slug: "advanced-7", name: "Advanced", credits: "07", desc: "Mock credits • Intensive preparation", price: "৳1,990" },
  { slug: "professional-10", name: "Professional", credits: "10", desc: "Mock credits • Comprehensive practice", price: "৳2,690" },
];

export default function MockTestsPage() {
  return (
    <main className="bg-slate-50 min-h-screen">
      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-slate-950 via-[#1a0b2e] to-slate-900 text-white py-16 px-4">
        <div className="max-w-6xl mx-auto text-center space-y-5">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>IELTS ESSENCE • Computer-Delivered Mock Portal</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Premium IELTS Mock Test Portal
          </h1>
          <p className="text-slate-300 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            Experience realistic Academic &amp; General Training IELTS mock exams with server-controlled timers, automatic Listening &amp; Reading marking, AI-assisted Writing feedback, and Expert Speaking evaluation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="px-7 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition-colors inline-flex items-center gap-2"
            >
              <span>Student Login / Start Mock</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/admin"
              className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition-colors inline-flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Admin Maintenance Dashboard</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Modules Strip */}
      <section className="max-w-6xl mx-auto px-4 -mt-8 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Headphones, title: "Listening", sub: "4 Sections • Multiple Formats", color: "text-blue-600 bg-blue-50" },
            { icon: BookOpen, title: "Reading", sub: "3 Passages • 40 Questions (Split-Screen)", color: "text-emerald-600 bg-emerald-50" },
            { icon: PenTool, title: "Writing", sub: "Task 1 & Task 2 • AI + Expert Eval", color: "text-amber-600 bg-amber-50" },
            { icon: Mic, title: "Speaking", sub: "Part 1, 2 & 3 • Instructor Evaluation", color: "text-rose-600 bg-rose-50" },
          ].map((m, i) => {
            const Icon = m.icon;
            return (
              <div key={i} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${m.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-slate-900 text-base">{m.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{m.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Commercial Plans */}
      <section className="max-w-6xl mx-auto px-4 py-16 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            IELTS ESSENCE Premium Access Plans
          </h2>
          <p className="text-sm text-slate-500">
            bKash, Nagad &amp; Bank Transfer supported with server-verified activation
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {SAMPLE_PLANS.map((plan) => (
            <div key={plan.slug} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-600">{plan.name}</span>
                <div className="text-4xl font-black text-slate-900 mt-2">{plan.credits}</div>
                <p className="text-xs text-slate-500 mt-1">{plan.desc}</p>
              </div>
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-lg font-black text-slate-900">{plan.price}</span>
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition-colors"
                >
                  Select Plan
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
              Premium Plus
            </span>
            <h3 className="text-xl font-black">Up to 20 Mock Credits + Additional Evaluation Benefits</h3>
            <p className="text-xs text-slate-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Includes Cambridge 15–21 pattern mocks, analytics &amp; downloadable PDF reports</span>
            </p>
          </div>
          <Link
            href="/login"
            className="shrink-0 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition-colors"
          >
            Get Started →
          </Link>
        </div>
      </section>
    </main>
  );
}
