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

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No audio file provided" }, { status: 400 });

    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json({ error: "Recording too large (max 20MB)" }, { status: 400 });
    }

    const adminSb = createAdminClient();
    const bucketName = "speaking-recordings";
    const { data: buckets } = await adminSb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === bucketName)) {
      await adminSb.storage.createBucket(bucketName, { public: true });
    }

    const fileName = `${user.id}/${Date.now()}.webm`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await adminSb.storage
      .from(bucketName)
      .upload(fileName, buffer, {
        contentType: file.type || "audio/webm",
        upsert: false,
      });

    if (uploadErr) throw uploadErr;

    const { data: urlData } = adminSb.storage.from(bucketName).getPublicUrl(fileName);
    return NextResponse.json({ url: urlData.publicUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload speaking recording" },
      { status: 500 }
    );
  }
}
