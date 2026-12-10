import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif." }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("memories")
      .select("*")
      .order("visited_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ memories: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat kenangan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const placeId = String(formData.get("placeId") || "").trim();
    const visitedAt = String(formData.get("visitedAt") || "").trim();
    const ratingWiliRaw = formData.get("ratingWili");
    const ratingEbyyRaw = formData.get("ratingEbyy");
    const journalNote = String(formData.get("journalNote") || "").trim();
    const existingPhotosRaw = String(formData.get("existingPhotos") || "[]");
    const files = formData.getAll("photos") as File[];

    if (!placeId || !visitedAt) {
      return NextResponse.json(
        { error: "Tempat dan tanggal kunjungan wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    let keptPhotos: string[] = [];
    try {
      const parsed = JSON.parse(existingPhotosRaw);
      if (Array.isArray(parsed)) keptPhotos = parsed;
    } catch {
      keptPhotos = [];
    }

    const uploadedUrls: string[] = [];
    for (let i = 0; i < Math.min(files.length, 6); i++) {
      const file = files[i];
      if (!file || file.size === 0) continue;
      const buf = await file.arrayBuffer();
      const storagePath = `${placeId}/memory_${Date.now()}_${i}.jpg`;
      const { error: upErr } = await supabase.storage
        .from("memory-photos")
        .upload(storagePath, buf, {
          contentType: file.type || "image/jpeg",
          upsert: true,
        });

      if (!upErr) {
        const { data: pub } = supabase.storage
          .from("memory-photos")
          .getPublicUrl(storagePath);
        if (pub?.publicUrl) uploadedUrls.push(pub.publicUrl);
      }
    }

    const couplePhotos = [...keptPhotos, ...uploadedUrls];
    const ratingWili = ratingWiliRaw ? Number(ratingWiliRaw) : null;
    const ratingEbyy = ratingEbyyRaw ? Number(ratingEbyyRaw) : null;

    // Pastikan status tempat ikut menjadi 'visited'
    await supabase.from("places").update({ status: "visited" }).eq("id", placeId);

    // Cek apakah kenangan untuk tempat ini sudah ada (upsert sederhana per place_id)
    const { data: existing } = await supabase
      .from("memories")
      .select("id")
      .eq("place_id", placeId)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabase
        .from("memories")
        .update({
          visited_at: visitedAt,
          rating_wili: ratingWili,
          rating_ebyy: ratingEbyy,
          journal_note: journalNote || null,
          couple_photos: couplePhotos,
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ memory: data });
    }

    const { data, error } = await supabase
      .from("memories")
      .insert({
        place_id: placeId,
        visited_at: visitedAt,
        rating_wili: ratingWili,
        rating_ebyy: ratingEbyy,
        journal_note: journalNote || null,
        couple_photos: couplePhotos,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ memory: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan kenangan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
