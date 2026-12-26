import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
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

    if (!["admin", "instructor"].includes(profile?.role || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    const maxBytes = 25 * 1024 * 1024; // 25MB
    if (file.size > maxBytes) {
      return NextResponse.json({ error: "File too large (max 25MB)" }, { status: 400 });
    }

    const adminSb = createAdminClient();
    const bucketName = "mock-audio";

    // Ensure public bucket exists
    const { data: buckets } = await adminSb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === bucketName)) {
      await adminSb.storage.createBucket(bucketName, { public: true });
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "mp3";
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await adminSb.storage
      .from(bucketName)
      .upload(safeName, buffer, {
        contentType: file.type || "audio/mpeg",
        upsert: false,
      });

    if (uploadErr) throw uploadErr;

    const { data: urlData } = adminSb.storage.from(bucketName).getPublicUrl(safeName);
    return NextResponse.json({ url: urlData.publicUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Audio upload failed" },
      { status: 500 }
    );
  }
}
