import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { detectKalselRegency, isWithinKalsel } from "@/lib/kalsel";
import type { PlaceSearchCandidate } from "@/types/place";

interface SerperPlaceItem {
  position?: number;
  title?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  cid?: string;
  placeId?: string;
  thumbnailUrl?: string;
}

interface SerperPlacesResponse {
  places?: SerperPlaceItem[];
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Sesi belum aktif. Masukkan passcode dulu." }, { status: 401 });
  }

  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "SERPER_API_KEY belum dikonfigurasi di server (.env.local)." },
      { status: 500 }
    );
  }

  try {
    const { query } = (await request.json()) as { query?: string };
    const cleanQuery = (query ?? "").trim();

    if (cleanQuery.length < 2) {
      return NextResponse.json(
        { error: "Ketik minimal 2 karakter nama tempat di Kalimantan Selatan." },
        { status: 400 }
      );
    }

    const res = await fetch("https://google.serper.dev/places", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": apiKey,
      },
      body: JSON.stringify({
        q: `${cleanQuery} Kalimantan Selatan`,
        gl: "id",
        hl: "id",
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return NextResponse.json(
        { error: `Serper Places API error (${res.status}): ${detail}` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as SerperPlacesResponse;
    const rawPlaces = data.places ?? [];

    const candidates: PlaceSearchCandidate[] = rawPlaces
      .filter((p) => p.title && typeof p.latitude === "number" && typeof p.longitude === "number")
      // Prioritaskan tempat yang koordinatnya berada di Kalimantan Selatan
      .filter((p) => isWithinKalsel(p.latitude!, p.longitude!) || (p.address ?? "").toLowerCase().includes("kalimantan selatan"))
      .slice(0, 6)
      .map((p, idx) => {
        const address = p.address ?? "Kalimantan Selatan";
        const uniqueId = p.cid || p.placeId || `serper_${Date.now()}_${idx}`;
        return {
          googlePlaceId: String(uniqueId),
          name: p.title!,
          address,
          lat: p.latitude!,
          lng: p.longitude!,
          suggestedRegency: detectKalselRegency(address),
          thumbnailUrl: p.thumbnailUrl,
        };
      });

    return NextResponse.json({ candidates });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mencari tempat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
