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

    const supabase = getSupabaseAdminClient();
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
