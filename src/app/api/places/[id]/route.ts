import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  KALSEL_REGENCIES,
  PLACE_CATEGORIES,
  type KalselRegency,
  type PlaceCategory,
  type PlaceStatus,
} from "@/lib/kalsel";

interface UpdatePlacePayload {
  status?: PlaceStatus;
  category?: PlaceCategory;
  regency?: KalselRegency;
  wishlist_note?: string | null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const contentType = request.headers.get("content-type") || "";
    const supabase = getSupabaseAdminClient();

    // Upload tambahan foto manual ke place-photos
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const files = formData.getAll("photos") as File[];
      if (files.length === 0) {
        return NextResponse.json({ error: "Pilih minimal 1 foto." }, { status: 400 });
      }

      const { data: currentPlace, error: fetchErr } = await supabase
        .from("places")
        .select("id, google_place_id, auto_photos")
        .eq("id", id)
        .single();

      if (fetchErr || !currentPlace) {
        return NextResponse.json({ error: "Tempat tidak ditemukan." }, { status: 404 });
      }

      const folderKey = (currentPlace.google_place_id || currentPlace.id).replace(/[^a-zA-Z0-9_-]/g, "_");
      const existingPhotos: string[] = Array.isArray(currentPlace.auto_photos)
        ? currentPlace.auto_photos
        : [];
      const newUrls: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file || file.size === 0) continue;
        const buf = await file.arrayBuffer();
        const storagePath = `${folderKey}/custom_${Date.now()}_${i}.jpg`;
        const { error: upErr } = await supabase.storage
          .from("place-photos")
          .upload(storagePath, buf, {
            contentType: file.type || "image/jpeg",
            upsert: true,
          });
        if (!upErr) {
          const { data: pub } = supabase.storage.from("place-photos").getPublicUrl(storagePath);
          if (pub?.publicUrl) newUrls.push(pub.publicUrl);
        }
      }

      const { data: updated, error: updErr } = await supabase
        .from("places")
        .update({ auto_photos: [...existingPhotos, ...newUrls] })
        .eq("id", id)
        .select()
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({ place: updated });
    }

    const body = (await request.json()) as UpdatePlacePayload;
    const updates: Record<string, unknown> = {};

    if (body.status === "wishlist" || body.status === "visited") {
      updates.status = body.status;
    }
    if (body.category && PLACE_CATEGORIES.includes(body.category)) {
      updates.category = body.category;
    }
    if (body.regency && KALSEL_REGENCIES.includes(body.regency)) {
      updates.regency = body.regency;
    }
    if (body.wishlist_note !== undefined) {
      updates.wishlist_note = body.wishlist_note?.trim() || null;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Tidak ada perubahan yang dikirim." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("places")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ place: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memperbarui tempat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdminClient();

    // Ambil metadata agar file di Supabase Storage ikut dibersihkan
    const { data: place } = await supabase
      .from("places")
      .select("id, google_place_id")
      .eq("id", id)
      .maybeSingle();

    if (place) {
      const folderKey = (place.google_place_id || place.id).replace(/[^a-zA-Z0-9_-]/g, "_");
      const { data: placeFiles } = await supabase.storage.from("place-photos").list(folderKey);
      if (placeFiles && placeFiles.length > 0) {
        await supabase.storage
          .from("place-photos")
          .remove(placeFiles.map((f) => `${folderKey}/${f.name}`));
      }

      const { data: memFiles } = await supabase.storage.from("memory-photos").list(place.id);
      if (memFiles && memFiles.length > 0) {
        await supabase.storage
          .from("memory-photos")
          .remove(memFiles.map((f) => `${place.id}/${f.name}`));
      }
    }

    const { error } = await supabase.from("places").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menghapus tempat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
