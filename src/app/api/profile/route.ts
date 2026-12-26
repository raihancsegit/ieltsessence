import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const fullName = String(body.full_name || "").trim();
    const targetBand = Math.max(4, Math.min(9, Number(body.target_band) || 7.0));

    if (!fullName) {
      return NextResponse.json({ error: "Full name is required" }, { status: 400 });
    }

    const adminSb = createAdminClient();
    const { data, error } = await adminSb
      .from("profiles")
      .update({ full_name: fullName, target_band: targetBand })
      .eq("id", user.id)
      .select("full_name, target_band")
      .single();

    if (error) throw error;
    return NextResponse.json({ profile: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update profile" },
      { status: 500 }
    );
  }
}
