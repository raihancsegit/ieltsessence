import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminSb = createAdminClient();
    const { data, error } = await adminSb
      .from("transactions")
      .select("id, provider, amount_bdt, currency, trx_id, status, created_at, plans(name, mock_credits, evaluation_credits)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) throw error;
    return NextResponse.json({ transactions: data || [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load transactions" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Please login first to purchase a plan" }, { status: 401 });
    }

    const body = await request.json();
    const planSlug = String(body.plan_slug || "").trim();
    const provider = ["bkash", "nagad", "bank_transfer"].includes(body.provider)
      ? body.provider
      : "bkash";
    const trxId = String(body.trx_id || "").trim();

    if (!planSlug || trxId.length < 4) {
      return NextResponse.json(
        { error: "Valid plan and Transaction ID (TrxID) are required" },
        { status: 400 }
      );
    }

    const adminSb = createAdminClient();
    const { data: plan, error: planErr } = await adminSb
      .from("plans")
      .select("id, name, price_bdt, mock_credits, evaluation_credits")
      .eq("slug", planSlug)
      .single();

    if (planErr || !plan) {
      return NextResponse.json({ error: "Selected plan not found" }, { status: 404 });
    }

    const { data: tx, error: txErr } = await adminSb
      .from("transactions")
      .insert({
        user_id: user.id,
        plan_id: plan.id,
        provider,
        amount_bdt: plan.price_bdt,
        currency: "BDT",
        trx_id: trxId,
        status: "pending",
      })
      .select("*")
      .single();

    if (txErr) throw txErr;

    return NextResponse.json({
      transaction: tx,
      message: "Payment submitted! Admin will verify your TrxID and activate credits shortly.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit payment" },
      { status: 500 }
    );
  }
}
