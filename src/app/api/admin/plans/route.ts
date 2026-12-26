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
    return { error: "Forbidden", status: 403 as const };
  }
  return { user };
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await request.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Plan ID required" }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.tagline === "string") updates.tagline = body.tagline.trim();
    if (typeof body.price_bdt === "number") updates.price_bdt = Math.max(0, body.price_bdt);
    if (typeof body.mock_credits === "number") updates.mock_credits = Math.max(0, body.mock_credits);
    if (typeof body.evaluation_credits === "number") {
      updates.evaluation_credits = Math.max(0, body.evaluation_credits);
    }
    if (typeof body.is_active === "boolean") updates.is_active = body.is_active;

    const adminSb = createAdminClient();
    const { data, error } = await adminSb
      .from("plans")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ plan: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update plan" },
      { status: 500 }
    );
  }
}
