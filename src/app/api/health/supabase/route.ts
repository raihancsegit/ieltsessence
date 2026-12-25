import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !anonKey) {
    return NextResponse.json(
      {
        connected: false,
        error: "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not set.",
      },
      { status: 503 }
    );
  }

  try {
    const supabase = await createClient();
    const { data: plans, error: plansErr } = await supabase
      .from("plans")
      .select("slug, name, price_bdt")
      .limit(5);

    const { count: testsCount, error: testsErr } = await supabase
      .from("mock_tests")
      .select("id", { count: "exact", head: true });

    if (plansErr || testsErr) {
      return NextResponse.json(
        {
          connected: false,
          error: plansErr?.message || testsErr?.message,
          hint: "Run supabase/schema.sql in your Supabase SQL Editor.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      connected: true,
      plansSeeded: plans?.length ?? 0,
      mockTestsCount: testsCount ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
