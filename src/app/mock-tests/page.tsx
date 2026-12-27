import React from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PlanCheckoutModal from "@/components/mock-tests/PlanCheckoutModal";
import { BookOpen, Headphones, PenTool, Mic, Sparkles, CheckCircle2, ArrowRight, ShieldCheck, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

const FALLBACK_PLANS = [
  { slug: "starter-3", name: "Starter", mock_credits: 3, evaluation_credits: 1, tagline: "Mock credits • For beginners", price_bdt: 990 },
  { slug: "standard-5", name: "Standard", mock_credits: 5, evaluation_credits: 2, tagline: "Mock credits • Regular practice", price_bdt: 1490 },
  { slug: "advanced-7", name: "Advanced", mock_credits: 7, evaluation_credits: 4, tagline: "Mock credits • Intensive preparation", price_bdt: 1990 },
  { slug: "professional-10", name: "Professional", mock_credits: 10, evaluation_credits: 6, tagline: "Mock credits • Comprehensive practice", price_bdt: 2690 },
];

export default async function MockTestsPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string }>;
}) {
  const { track } = await searchParams;
  const activeTrack = track === "academic" || track === "general" ? track : null;

  let liveTests: Array<{
    id: string;
    slug: string;
    title: string;
    description: string;
    track: string;
    mode: string;
    is_free: boolean;
    duration_minutes: number;
  }> = [];
  let livePlans = FALLBACK_PLANS;

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
    if (url && key) {
      const supabase = await createClient();
      let testsQuery = supabase
        .from("mock_tests")
        .select("id, slug, title, description, track, mode, is_free, duration_minutes")
        .eq("is_published", true);
      if (activeTrack) {
        testsQuery = testsQuery.eq("track", activeTrack);
      }
      const [testsRes, plansRes] = await Promise.all([
        testsQuery.order("created_at", { ascending: false }),
        supabase.from("plans").select("slug, name, mock_credits, evaluation_credits, tagline, price_bdt").eq("is_active", true).order("sort_order").limit(4),
      ]);
      if (testsRes.data) liveTests = testsRes.data;
      if (plansRes.data && plansRes.data.length > 0) livePlans = plansRes.data;
    }
  } catch {
    // Use fallback plans
  }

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
              href="/mock-tests/demo"
              className="px-7 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition-colors inline-flex items-center gap-2"
            >
              <span>Try Interactive Demo (4 Modules)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-sm transition-colors inline-flex items-center gap-2"
            >
              <span>Student Login</span>
            </Link>
            <Link
              href="/admin"
              className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition-colors inline-flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Admin Dashboard</span>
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

      {/* Published Mock Tests from Supabase */}
      {liveTests.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pt-14 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-black text-slate-900">Available Mock Tests</h2>
              <p className="text-xs text-slate-500 mt-0.5">Live tests loaded directly from Supabase</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {liveTests.map((t) => (
              <div key={t.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[11px] font-bold uppercase border border-purple-200">
                      {t.track} • {t.mode}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${t.is_free ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                      {t.is_free ? "Free Sample" : "Premium"}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-slate-900">{t.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{t.description}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-semibold inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {t.duration_minutes} mins
                  </span>
                  <Link
                    href={`/mock-tests/${t.id}`}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition-colors"
                  >
                    {t.is_free ? "Start Free Test →" : "Start Test →"}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
          {livePlans.map((plan) => (
            <div key={plan.slug} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-600">{plan.name}</span>
                <div className="text-4xl font-black text-slate-900 mt-2">
                  {String(plan.mock_credits).padStart(2, "0")}
                </div>
                <p className="text-xs text-slate-500 mt-1">{plan.tagline}</p>
              </div>
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-black text-slate-900">৳{plan.price_bdt}</span>
                  <span className="text-[11px] font-bold text-slate-500">
                    +{plan.evaluation_credits} Eval
                  </span>
                </div>
                <PlanCheckoutModal plan={plan} />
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
