import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";
import type { KalselRegency, PlaceCategory, PlaceStatus } from "@/lib/kalsel";

interface CreatePlacePayload {
  googlePlaceId?: string | null;
  name: string;
  regency: KalselRegency;
  category: PlaceCategory;
  status?: PlaceStatus;
  address?: string;
  lat: number;
  lng: number;
  thumbnailUrl?: string;
  wishlistNote?: string;
}

interface SerperImageItem {
  imageUrl?: string;
  thumbnailUrl?: string;
}

interface SerperImagesResponse {
  images?: SerperImageItem[];
}

async function fetchAndCacheSerperPhotos(
  placeKey: string,
  placeName: string,
  regency: string,
  fallbackThumbnail?: string
): Promise<string[]> {
  const apiKey = process.env.SERPER_API_KEY;
  const candidateUrls: string[] = [];

  if (apiKey) {
    try {
      const res = await fetch("https://google.serper.dev/images", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
        body: JSON.stringify({
          q: `${placeName} ${regency} Kalimantan Selatan`,
          gl: "id",
          hl: "id",
          num: 8,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as SerperImagesResponse;
        for (const item of data.images ?? []) {
          if (item.imageUrl) candidateUrls.push(item.imageUrl);
          else if (item.thumbnailUrl) candidateUrls.push(item.thumbnailUrl);
        }
      }
    } catch {
      // Lanjutkan ke fallback thumbnail bila gagal
    }
  }

  if (fallbackThumbnail && !candidateUrls.includes(fallbackThumbnail)) {
    candidateUrls.push(fallbackThumbnail);
  }

  const supabase = getSupabaseAdminClient();
  const cachedUrls: string[] = [];

  for (const imgUrl of candidateUrls) {
    if (cachedUrls.length >= 4) break;
    try {
      const imgRes = await fetch(imgUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ExplorerListEbyy/1.0)",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!imgRes.ok) continue;

      const contentType = imgRes.headers.get("content-type") || "";
      if (!contentType.startsWith("image/")) continue;

      const ext = contentType.includes("png")
        ? "png"
        : contentType.includes("webp")
        ? "webp"
        : "jpg";
      const arrayBuf = await imgRes.arrayBuffer();
      if (arrayBuf.byteLength < 2000) continue;

      const storagePath = `${placeKey}/photo_${cachedUrls.length + 1}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("place-photos")
        .upload(storagePath, arrayBuf, {
          contentType,
          upsert: true,
        });

      if (uploadErr) continue;

      const { data: publicData } = supabase.storage
        .from("place-photos")
        .getPublicUrl(storagePath);

      if (publicData?.publicUrl) {
        cachedUrls.push(publicData.publicUrl);
      }
    } catch {
      // Lewati URL gambar yang timeout atau diblokir hotlink-nya
    }
  }

  return cachedUrls;
}

export async function GET() {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif." }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("places")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ places: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat daftar tempat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif." }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";

    // Mode FormData (Input Manual + Upload Foto Sendiri)
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const name = String(formData.get("name") || "").trim();
      const regency = String(formData.get("regency") || "Kota Banjarmasin") as KalselRegency;
      const category = String(formData.get("category") || "Hidden Gem") as PlaceCategory;
      const address = String(formData.get("address") || "").trim();
      const lat = Number(formData.get("lat"));
      const lng = Number(formData.get("lng"));
      const wishlistNote = String(formData.get("wishlistNote") || "").trim();
      const files = formData.getAll("photos") as File[];

      if (!name || Number.isNaN(lat) || Number.isNaN(lng)) {
        return NextResponse.json(
          { error: "Nama tempat dan koordinat wajib diisi." },
          { status: 400 }
        );
      }

      const placeKey = `manual_${Date.now()}`;
      const supabase = getSupabaseAdminClient();
      const uploadedUrls: string[] = [];

      for (let i = 0; i < Math.min(files.length, 4); i++) {
        const file = files[i];
        if (!file || file.size === 0) continue;
        const buf = await file.arrayBuffer();
        const storagePath = `${placeKey}/photo_${i + 1}.jpg`;
        const { error: upErr } = await supabase.storage
          .from("place-photos")
          .upload(storagePath, buf, {
            contentType: file.type || "image/jpeg",
            upsert: true,
          });
        if (!upErr) {
          const { data: pub } = supabase.storage.from("place-photos").getPublicUrl(storagePath);
          if (pub?.publicUrl) uploadedUrls.push(pub.publicUrl);
        }
      }

      // Jika user tidak upload foto, coba ambilkan foto otomatis dari Serper Images
      const finalPhotos =
        uploadedUrls.length > 0
          ? uploadedUrls
          : await fetchAndCacheSerperPhotos(placeKey, name, regency);

      const { data, error } = await supabase
        .from("places")
        .insert({
          google_place_id: placeKey,
          name,
          regency,
          category,
          status: "wishlist",
          address: address || `${regency}, Kalimantan Selatan`,
          lat,
          lng,
          auto_photos: finalPhotos,
          wishlist_note: wishlistNote || null,
          created_by: session.actor ?? "Wili",
        })
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ place: data }, { status: 201 });
    }

    // Mode JSON (Hasil Pencarian Serper)
    const body = (await request.json()) as CreatePlacePayload;
    if (!body.name || typeof body.lat !== "number" || typeof body.lng !== "number") {
      return NextResponse.json(
        { error: "Nama tempat dan koordinat wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    if (body.googlePlaceId) {
      const { data: existing } = await supabase
        .from("places")
        .select("id, name")
        .eq("google_place_id", body.googlePlaceId)
        .maybeSingle();

      if (existing) {
        return NextResponse.json(
          { error: `"${existing.name}" sudah ada di daftar eksplorasi kalian.` },
          { status: 409 }
        );
      }
    }

    const placeKey = (body.googlePlaceId || `manual_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    const autoPhotos = await fetchAndCacheSerperPhotos(
      placeKey,
      body.name,
      body.regency,
      body.thumbnailUrl
    );

    const { data, error } = await supabase
      .from("places")
      .insert({
        google_place_id: body.googlePlaceId ?? null,
        name: body.name,
        regency: body.regency,
        category: body.category,
        status: body.status ?? "wishlist",
        address: body.address ?? null,
        lat: body.lat,
        lng: body.lng,
        auto_photos: autoPhotos,
        wishlist_note: body.wishlistNote ?? null,
        created_by: session.actor ?? "Wili",
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Tempat ini sudah ada di daftar eksplorasi kalian." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ place: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan tempat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
