import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized: Please login first", status: 401 as const };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return { error: "Forbidden: Admin role required", status: 403 as const };
    }
    return { user };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Supabase configuration missing",
      status: 500 as const,
    };
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const track = body.track === "general" ? "general" : "academic";
    const mode = ["full", "listening", "reading", "writing", "speaking"].includes(body.mode)
      ? body.mode
      : "full";
    const isFree = Boolean(body.is_free);
    const duration = Math.max(15, Math.min(240, Number(body.duration_minutes) || 165));

    if (!title) {
      return NextResponse.json({ error: "Test title is required" }, { status: 400 });
    }

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString().slice(-4);

    const adminSb = createAdminClient();
    const { data, error } = await adminSb
      .from("mock_tests")
      .insert({
        slug,
        title,
        description: String(body.description || "Computer-delivered IELTS simulation."),
        track,
        mode,
        is_free: isFree,
        is_published: true,
        duration_minutes: duration,
        created_by: auth.user.id,
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ test: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create test" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const id = String(body.id || "");
    const is_published = Boolean(body.is_published);
    if (!id) return NextResponse.json({ error: "Test ID required" }, { status: 400 });

    const adminSb = createAdminClient();
    const { data, error } = await adminSb
      .from("mock_tests")
      .update({ is_published })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ test: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update test" },
      { status: 500 }
    );
  }
}
