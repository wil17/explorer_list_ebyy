"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { PinGate } from "@/components/PinGate";
import { PLACE_CATEGORIES, type PlaceCategory } from "@/lib/kalsel";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { PlaceRecord, PlaceSearchCandidate } from "@/types/place";

export default function HomePage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [actor, setActor] = useState("Wili");

  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<PlaceSearchCandidate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory>("Cafe");
  const [wishlistNote, setWishlistNote] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPlaces = useCallback(async () => {
    const res = await fetch("/api/places");
    if (res.ok) {
      const data = (await res.json()) as { places: PlaceRecord[] };
      setPlaces(data.places);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch("/api/auth/session");
        const data = (await res.json()) as { authenticated: boolean; actor?: string };
        setAuthenticated(data.authenticated);
        if (data.actor) setActor(data.actor);
        if (data.authenticated) {
          await loadPlaces();
        }
      } finally {
        setCheckingAuth(false);
      }
    };
    init();
  }, [loadPlaces]);

  useEffect(() => {
    if (!authenticated) return;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel("places-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "places" },
        () => {
          loadPlaces();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authenticated, loadPlaces]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setFeedback(null);
    setCandidates([]);

    try {
      const res = await fetch("/api/places/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = (await res.json()) as {
        candidates?: PlaceSearchCandidate[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "Gagal mencari tempat.");
        return;
      }
      setCandidates(data.candidates ?? []);
      if ((data.candidates ?? []).length === 0) {
        setFeedback("Tempat tidak ditemukan di area Kalimantan Selatan.");
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSavePlace = async (candidate: PlaceSearchCandidate) => {
    setSavingId(candidate.googlePlaceId);
    setFeedback(null);
    try {
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googlePlaceId: candidate.googlePlaceId,
          name: candidate.name,
          regency: candidate.suggestedRegency,
          category: selectedCategory,
          address: candidate.address,
          lat: candidate.lat,
          lng: candidate.lng,
          thumbnailUrl: candidate.thumbnailUrl,
          wishlistNote: wishlistNote.trim() || undefined,
        }),
      });

      const data = (await res.json()) as { place?: PlaceRecord; error?: string };
      if (!res.ok) {
        setFeedback(data.error || "Gagal menyimpan tempat.");
        return;
      }

      setCandidates([]);
      setSearchQuery("");
      setWishlistNote("");
      setFeedback(`"${candidate.name}" berhasil masuk daftar & fotonya sudah di-cache!`);
      await loadPlaces();
    } finally {
      setSavingId(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    setAuthenticated(false);
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-mutedink">
        Memuat ruang eksplorasi...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <PinGate
        onSuccess={async (loggedActor) => {
          setActor(loggedActor);
          setAuthenticated(true);
          await loadPlaces();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-skyaccent">
            <Sparkles className="h-3.5 w-3.5" />
            Kalimantan Selatan • Mode {actor}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
            Explorer List With Ebyy
          </h1>
        </div>
        <button
          onClick={handleLogout}
          title="Kunci sesi"
          className="inline-flex items-center gap-1.5 rounded-xl border border-stoneborder bg-white px-3 py-2 text-xs font-semibold text-mutedink transition hover:text-ink"
        >
          <LogOut className="h-4 w-4" />
          Kunci
        </button>
      </header>

      <section className="mb-8 rounded-3xl border border-stoneborder bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold text-ink">
          Tambah Destinasi Baru (Auto-Photo Serper)
        </h2>

        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mutedink" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari cafe, pantai, bukit di Kalsel... (mis: Bukit Matang Kaladan)"
              className="w-full rounded-2xl border border-stoneborder bg-ivory py-2.5 pl-10 pr-4 text-sm text-ink outline-none focus:border-skyaccent"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {searching ? "Mencari..." : "Cari Tempat"}
          </button>
        </form>

        {candidates.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-stoneborder pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-mutedink">Kategori:</span>
              {PLACE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? "bg-skyaccent text-white"
                      : "bg-ivory text-mutedink border border-stoneborder hover:text-ink"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={wishlistNote}
              onChange={(e) => setWishlistNote(e.target.value)}
              placeholder="Catatan singkat ajakan (opsional), mis: Cobain kopi sore di sini"
              className="w-full rounded-2xl border border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
            />

            <div className="grid gap-2.5">
              {candidates.map((c) => (
                <div
                  key={c.googlePlaceId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-stoneborder bg-ivory p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {c.thumbnailUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.thumbnailUrl}
                        alt={c.name}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">{c.name}</p>
                      <p className="truncate text-xs text-mutedink">{c.address}</p>
                      <p className="mt-1 text-[11px] font-medium text-skyaccent">
                        {c.suggestedRegency} • Siap ambil foto otomatis
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingId === c.googlePlaceId}
                    onClick={() => handleSavePlace(c)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-visited px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {savingId === c.googlePlaceId ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {feedback && (
          <p className="mt-3 text-xs font-medium text-skyaccent">{feedback}</p>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            Daftar Eksplorasi ({places.length})
          </h2>
        </div>

        {places.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-stoneborder bg-white p-10 text-center">
            <p className="text-sm font-medium text-mutedink">
              Belum ada tempat di daftar. Coba cari destinasi pertama di Kalimantan Selatan di atas!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {places.map((place) => (
              <article
                key={place.id}
                className="overflow-hidden rounded-3xl border border-stoneborder bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="relative h-44 w-full bg-ivory">
                  {place.auto_photos.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={place.auto_photos[0]}
                      alt={place.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-mutedink">
                      Foto belum tersedia
                    </div>
                  )}
                  <span
                    className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${
                      place.status === "visited"
                        ? "bg-visited text-white"
                        : "bg-wishlist text-white"
                    }`}
                  >
                    {place.status === "visited" ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Sudah Terlaksana
                      </>
                    ) : (
                      <>
                        <Clock className="h-3 w-3" /> Wishlist
                      </>
                    )}
                  </span>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-skyaccent">
                    <span>{place.category}</span>
                    <span className="text-mutedink">{place.regency}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-ink">{place.name}</h3>
                  {place.address && (
                    <p className="mt-1 flex items-start gap-1 text-xs text-mutedink line-clamp-1">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {place.address}
                    </p>
                  )}
                  {place.wishlist_note && (
                    <p className="mt-2 rounded-xl bg-ivory px-3 py-2 text-xs text-ink">
                      “{place.wishlist_note}”
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
