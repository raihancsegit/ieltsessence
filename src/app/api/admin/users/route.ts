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
    return { error: "Forbidden: Admin role required", status: 403 as const };
  }
  return { user };
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "").trim();
    const fullName = String(body.full_name || "").trim();
    const role = ["student", "instructor", "admin"].includes(body.role) ? body.role : "instructor";

    if (!email || password.length < 6) {
      return NextResponse.json(
        { error: "Valid email and password (min 6 chars) are required" },
        { status: 400 }
      );
    }

    const adminSb = createAdminClient();
    const { data: created, error: createErr } = await adminSb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName || email.split("@")[0] },
    });

    if (createErr || !created.user) {
      throw createErr || new Error("Failed to create auth user");
    }

    const { data: profile, error: profErr } = await adminSb
      .from("profiles")
      .upsert({
        id: created.user.id,
        email,
        full_name: fullName || email.split("@")[0],
        role,
        mock_credits: role === "student" ? 2 : 0,
        evaluation_credits: role === "student" ? 1 : 0,
      })
      .select("id, email, full_name, role, mock_credits, evaluation_credits, target_band, created_at")
      .single();

    if (profErr) throw profErr;
    return NextResponse.json({ user: profile });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create user" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await request.json();
    const targetId = String(body.id || "");
    if (!targetId) return NextResponse.json({ error: "User ID required" }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (typeof body.full_name === "string") {
      updates.full_name = body.full_name.trim();
    }
    if (body.role && ["student", "instructor", "admin"].includes(body.role)) {
      updates.role = body.role;
    }
    if (typeof body.mock_credits === "number") {
      updates.mock_credits = Math.max(0, body.mock_credits);
    }
    if (typeof body.evaluation_credits === "number") {
      updates.evaluation_credits = Math.max(0, body.evaluation_credits);
    }
    if (typeof body.target_band === "number") {
      updates.target_band = Math.max(4, Math.min(9, body.target_band));
    }

    const adminSb = createAdminClient();
    if (typeof body.password === "string" && body.password.trim().length >= 6) {
      const { error: pwErr } = await adminSb.auth.admin.updateUserById(targetId, {
        password: body.password.trim(),
      });
      if (pwErr) throw pwErr;
    }

    const { data, error } = await adminSb
      .from("profiles")
      .update(updates)
      .eq("id", targetId)
      .select("id, email, full_name, role, mock_credits, evaluation_credits, target_band, created_at")
      .single();

    if (error) throw error;
    return NextResponse.json({ user: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const { searchParams } = new URL(request.url);
    const targetId = searchParams.get("id");
    if (!targetId) return NextResponse.json({ error: "User ID required" }, { status: 400 });
    if (targetId === auth.user.id) {
      return NextResponse.json({ error: "You cannot delete your own active admin account" }, { status: 400 });
    }

    const adminSb = createAdminClient();
    const { error } = await adminSb.auth.admin.deleteUser(targetId);
    if (error) throw error;

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete user" },
      { status: 500 }
    );
  }
}
