import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized", status: 401 as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return { error: "Forbidden: Admin required", status: 403 as const };
  }
  return { user };
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await request.json();
    const txId = String(body.id || "");
    const action = body.action === "verify" ? "verify" : "reject";
    if (!txId) return NextResponse.json({ error: "Transaction ID required" }, { status: 400 });

    const adminSb = createAdminClient();
    const { data: tx, error: txErr } = await adminSb
      .from("transactions")
      .select("id, user_id, plan_id, status, plans(mock_credits, evaluation_credits)")
      .eq("id", txId)
      .single();

    if (txErr || !tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    if (tx.status !== "pending") {
      return NextResponse.json({ error: `Transaction already ${tx.status}` }, { status: 400 });
    }

    const newStatus = action === "verify" ? "verified" : "rejected";
    const { data: updatedTx, error: updErr } = await adminSb
      .from("transactions")
      .update({
        status: newStatus,
        verified_by: auth.user.id,
        verified_at: new Date().toISOString(),
      })
      .eq("id", txId)
      .select("id, status, verified_at")
      .single();

    if (updErr) throw updErr;

    if (action === "verify") {
      const planInfo = Array.isArray(tx.plans) ? tx.plans[0] : tx.plans;
      const addMock = Number(planInfo?.mock_credits || 0);
      const addEval = Number(planInfo?.evaluation_credits || 0);

      const { data: prof } = await adminSb
        .from("profiles")
        .select("mock_credits, evaluation_credits")
        .eq("id", tx.user_id)
        .single();

      if (prof) {
        await adminSb
          .from("profiles")
          .update({
            mock_credits: (prof.mock_credits || 0) + addMock,
            evaluation_credits: (prof.evaluation_credits || 0) + addEval,
          })
          .eq("id", tx.user_id);
      }
    }

    return NextResponse.json({ transaction: updatedTx });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process transaction" },
      { status: 500 }
    );
  }
}
