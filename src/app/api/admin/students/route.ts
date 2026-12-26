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

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const studentId = String(body.id || "");
    const mockCredits = Math.max(0, Number(body.mock_credits) || 0);
    const evalCredits = Math.max(0, Number(body.evaluation_credits) || 0);

    if (!studentId) {
      return NextResponse.json({ error: "Student ID is required" }, { status: 400 });
    }

    const adminSb = createAdminClient();
    const { data, error } = await adminSb
      .from("profiles")
      .update({ mock_credits: mockCredits, evaluation_credits: evalCredits })
      .eq("id", studentId)
      .select("id, email, full_name, role, mock_credits, evaluation_credits, target_band, created_at")
      .single();

    if (error) throw error;
    return NextResponse.json({ student: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update student" },
      { status: 500 }
    );
  }
}
