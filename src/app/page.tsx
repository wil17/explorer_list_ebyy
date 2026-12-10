"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Filter,
  Heart,
  LayoutGrid,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { KalselProgressPanel } from "@/components/KalselProgressPanel";
import { MemoriesPolaroidGrid } from "@/components/MemoriesPolaroidGrid";
import { MemoryModal } from "@/components/MemoryModal";
import { PinGate } from "@/components/PinGate";
import { PlaceDetailModal } from "@/components/PlaceDetailModal";
import { compressImageFile } from "@/lib/image-compress";
import {
  BANJARMASIN_CENTER,
  buildGoogleMapsDirectionUrl,
  calculateDistanceKm,
  estimateTravelTime,
  formatDistanceKm,
  type Coordinates,
} from "@/lib/geo";
import {
  KALSEL_REGENCIES,
  PLACE_CATEGORIES,
  type KalselRegency,
  type PlaceCategory,
  type PlaceStatus,
} from "@/lib/kalsel";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { MemoryRecord, PlaceRecord, PlaceSearchCandidate } from "@/types/place";

const KalselMap = dynamic(
  () => import("@/components/KalselMap").then((mod) => mod.KalselMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center rounded-3xl border border-stoneborder bg-white text-sm text-mutedink">
        Memuat peta Kalimantan Selatan...
      </div>
    ),
  }
);

type ViewMode = "grid" | "map" | "memories" | "progress";
type SortMode = "newest" | "nearest" | "name";
type AddMode = "search" | "manual";

export default function HomePage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [actor, setActor] = useState("Wili");

  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [selectedPlace, setSelectedPlace] = useState<PlaceRecord | null>(null);
  const [memoryTargetPlace, setMemoryTargetPlace] = useState<PlaceRecord | null>(null);

  // GPS & Estimasi Jarak
  const [origin, setOrigin] = useState<Coordinates>(BANJARMASIN_CENTER);
  const [hasLiveGps, setHasLiveGps] = useState(false);

  // Filter & Pencarian Daftar
  const [statusFilter, setStatusFilter] = useState<"all" | PlaceStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | PlaceCategory>("all");
  const [regencyFilter, setRegencyFilter] = useState<"all" | KalselRegency>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [listKeyword, setListKeyword] = useState("");

  // Form Tambah Tempat (Search vs Manual)
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [addMode, setAddMode] = useState<AddMode>("search");
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<PlaceSearchCandidate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory>("Cafe");
  const [wishlistNote, setWishlistNote] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // State Input Manual
  const [manualName, setManualName] = useState("");
  const [manualRegency, setManualRegency] = useState<KalselRegency>("Kota Banjarmasin");
  const [manualAddress, setManualAddress] = useState("");
  const [manualLat, setManualLat] = useState(String(BANJARMASIN_CENTER.lat));
  const [manualLng, setManualLng] = useState(String(BANJARMASIN_CENTER.lng));
  const [manualFiles, setManualFiles] = useState<File[]>([]);
  const [savingManual, setSavingManual] = useState(false);

  const loadAll = useCallback(async () => {
    const [placesRes, memoriesRes] = await Promise.all([
      fetch("/api/places"),
      fetch("/api/memories"),
    ]);
    if (placesRes.ok) {
      const pData = (await placesRes.json()) as { places: PlaceRecord[] };
      setPlaces(pData.places);
    }
    if (memoriesRes.ok) {
      const mData = (await memoriesRes.json()) as { memories: MemoryRecord[] };
      setMemories(mData.memories);
    }
  }, []);

  const requestGps = useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setHasLiveGps(true);
      },
      () => {
        setHasLiveGps(false);
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch("/api/auth/session");
        const data = (await res.json()) as { authenticated: boolean; actor?: string };
        setAuthenticated(data.authenticated);
        if (data.actor) setActor(data.actor);
        if (data.authenticated) {
          await loadAll();
          requestGps();
        }
      } finally {
        setCheckingAuth(false);
      }
    };
    init();
  }, [loadAll, requestGps]);

  useEffect(() => {
    if (!authenticated) return;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel("explorer-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "places" },
        () => {
          loadAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "memories" },
        () => {
          loadAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authenticated, loadAll]);

  const stats = useMemo(() => {
    const wishlist = places.filter((p) => p.status === "wishlist").length;
    const visited = places.filter((p) => p.status === "visited").length;
    const visitedRegencies = new Set(
      places.filter((p) => p.status === "visited").map((p) => p.regency)
    ).size;
    return { wishlist, visited, visitedRegencies };
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const kw = listKeyword.trim().toLowerCase();
    const list = places.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      if (regencyFilter !== "all" && p.regency !== regencyFilter) return false;
      if (kw) {
        const hay = `${p.name} ${p.address ?? ""} ${p.regency} ${p.wishlist_note ?? ""}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === "nearest") {
        const da = calculateDistanceKm(origin, { lat: a.lat, lng: a.lng });
        const db = calculateDistanceKm(origin, { lat: b.lat, lng: b.lng });
        return da - db;
      }
      if (sortMode === "name") {
        return a.name.localeCompare(b.name, "id");
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [places, statusFilter, categoryFilter, regencyFilter, listKeyword, sortMode, origin]);

  const memoryMap = useMemo(
    () => new Map(memories.map((m) => [m.place_id, m])),
    [memories]
  );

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
        setFeedback("Tempat tidak ditemukan. Coba mode 'Input Manual' di sebelah kanan!");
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
      await loadAll();
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    setSavingManual(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("name", manualName.trim());
      formData.append("regency", manualRegency);
      formData.append("category", selectedCategory);
      formData.append("address", manualAddress.trim());
      formData.append("lat", manualLat);
      formData.append("lng", manualLng);
      formData.append("wishlistNote", wishlistNote.trim());
      manualFiles.forEach((f) => formData.append("photos", f));

      const res = await fetch("/api/places", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { place?: PlaceRecord; error?: string };
      if (!res.ok) {
        setFeedback(data.error || "Gagal menyimpan tempat manual.");
        return;
      }

      setManualName("");
      setManualAddress("");
      setManualFiles([]);
      setWishlistNote("");
      setFeedback(`"${data.place?.name}" berhasil ditambahkan ke daftar!`);
      await loadAll();
    } finally {
      setSavingManual(false);
    }
  };

  const handleQuickToggleStatus = async (e: React.MouseEvent, place: PlaceRecord) => {
    e.stopPropagation();
    const nextStatus: PlaceStatus = place.status === "visited" ? "wishlist" : "visited";
    const res = await fetch(`/api/places/${place.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const data = (await res.json()) as { place: PlaceRecord };
      setPlaces((prev) => prev.map((p) => (p.id === place.id ? data.place : p)));
      if (nextStatus === "visited") {
        setMemoryTargetPlace(data.place);
      }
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
          await loadAll();
          requestGps();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 pb-20 sm:px-6">
      {/* Header Minimalis */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-skyaccent">
            <Sparkles className="h-3.5 w-3.5" />
            Kalimantan Selatan • Mode {actor}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Explorer List With Ebyy
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-ink px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            {showAddPanel ? "Tutup Form" : "Tambah Tempat"}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Kunci sesi"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-stoneborder bg-white px-3 py-2.5 text-xs font-semibold text-mutedink transition hover:text-ink"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Ringkasan Mini */}
      <section className="mb-6 grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => {
            setStatusFilter("wishlist");
            setViewMode("grid");
          }}
          className="rounded-2xl border border-stoneborder bg-white p-3.5 text-left shadow-sm transition hover:border-wishlist"
        >
          <p className="text-[11px] font-semibold text-mutedink">Wishlist</p>
          <p className="mt-1 text-xl font-bold text-wishlist">{stats.wishlist}</p>
        </button>
        <button
          type="button"
          onClick={() => setViewMode("memories")}
          className="rounded-2xl border border-stoneborder bg-white p-3.5 text-left shadow-sm transition hover:border-visited"
        >
          <p className="text-[11px] font-semibold text-mutedink">Terlaksana</p>
          <p className="mt-1 text-xl font-bold text-visited">{stats.visited}</p>
        </button>
        <button
          type="button"
          onClick={() => setViewMode("progress")}
          className="rounded-2xl border border-stoneborder bg-white p-3.5 text-left shadow-sm transition hover:border-skyaccent"
        >
          <p className="text-[11px] font-semibold text-mutedink">Kab/Kota Kalsel</p>
          <p className="mt-1 text-xl font-bold text-skyaccent">
            {stats.visitedRegencies}
            <span className="text-xs font-semibold text-mutedink">/13</span>
          </p>
        </button>
      </section>

      {/* Panel Tambah Tempat */}
      {(showAddPanel || places.length === 0) && (
        <section className="mb-6 rounded-3xl border border-stoneborder bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">
              Tambah Destinasi Baru di Kalimantan Selatan
            </h2>
            <div className="inline-flex rounded-xl border border-stoneborder bg-ivory p-1">
              <button
                type="button"
                onClick={() => setAddMode("search")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  addMode === "search" ? "bg-white text-ink shadow-sm" : "text-mutedink"
                }`}
              >
                Cari Otomatis
              </button>
              <button
                type="button"
                onClick={() => setAddMode("manual")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  addMode === "manual" ? "bg-white text-ink shadow-sm" : "text-mutedink"
                }`}
              >
                Input Manual
              </button>
            </div>
          </div>

          {addMode === "search" ? (
            <>
              <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mutedink" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari cafe, pantai, bukit... (mis: Bukit Matang Kaladan)"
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
                            : "border border-stoneborder bg-ivory text-mutedink hover:text-ink"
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
            </>
          ) : (
            <form onSubmit={handleSaveManual} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Nama tempat (mis: Hidden Gem Cafe Banua)"
                  className="rounded-2xl border border-stoneborder bg-ivory px-4 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <select
                  value={manualRegency}
                  onChange={(e) => setManualRegency(e.target.value as KalselRegency)}
                  className="rounded-2xl border border-stoneborder bg-ivory px-4 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
                >
                  {KALSEL_REGENCIES.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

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
                        : "border border-stoneborder bg-ivory text-mutedink hover:text-ink"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder="Alamat singkat (opsional)"
                  className="rounded-2xl border border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <input
                  type="text"
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  placeholder="Latitude"
                  className="rounded-2xl border border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    placeholder="Longitude"
                    className="min-w-0 flex-1 rounded-2xl border border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      requestGps();
                      setManualLat(String(origin.lat));
                      setManualLng(String(origin.lng));
                    }}
                    title="Pakai koordinat GPS saat ini"
                    className="rounded-2xl border border-stoneborder bg-ivory px-3 text-skyaccent hover:border-skyaccent"
                  >
                    <LocateFixed className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={wishlistNote}
                  onChange={(e) => setWishlistNote(e.target.value)}
                  placeholder="Catatan ajakan (opsional)"
                  className="rounded-2xl border border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-stoneborder bg-ivory px-4 py-2 text-xs font-semibold text-skyaccent hover:border-skyaccent">
                  <Camera className="h-4 w-4" />
                  {manualFiles.length > 0
                    ? `${manualFiles.length} foto siap diunggah`
                    : "Upload foto sendiri (atau kosongkan utk auto-foto)"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={async (e) => {
                      const list = Array.from(e.target.files ?? []).slice(0, 4);
                      const compressed = await Promise.all(list.map((f) => compressImageFile(f)));
                      setManualFiles(compressed);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingManual}
                className="w-full rounded-2xl bg-visited py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {savingManual ? "Menyimpan..." : "Simpan Destinasi Manual"}
              </button>
            </form>
          )}

          {feedback && (
            <p className="mt-3 text-xs font-medium text-skyaccent">{feedback}</p>
          )}
        </section>
      )}

      {/* Navigasi Utama: Daftar / Peta / Kenangan / Progress 13 Kab-Kota */}
      <section className="mb-5 space-y-3 rounded-3xl border border-stoneborder bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-2xl border border-stoneborder bg-ivory p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "grid" ? "bg-white text-ink shadow-sm" : "text-mutedink hover:text-ink"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Daftar ({filteredPlaces.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "map" ? "bg-white text-ink shadow-sm" : "text-mutedink hover:text-ink"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" /> Peta Kalsel
            </button>
            <button
              type="button"
              onClick={() => setViewMode("memories")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "memories" ? "bg-white text-ink shadow-sm" : "text-mutedink hover:text-ink"
              }`}
            >
              <Heart className="h-3.5 w-3.5 text-visited" /> Kenangan ({stats.visited})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("progress")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "progress" ? "bg-white text-ink shadow-sm" : "text-mutedink hover:text-ink"
              }`}
            >
              <Award className="h-3.5 w-3.5 text-wishlist" /> 13 Kab/Kota
            </button>
          </div>

          {(viewMode === "grid" || viewMode === "map") && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "wishlist", label: "Wishlist" },
                  { id: "visited", label: "Terlaksana" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === item.id
                      ? "bg-ink text-white"
                      : "bg-ivory text-mutedink hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {(viewMode === "grid" || viewMode === "map") && (
          <>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mutedink" />
                <input
                  type="text"
                  value={listKeyword}
                  onChange={(e) => setListKeyword(e.target.value)}
                  placeholder="Filter nama tempat..."
                  className="w-full rounded-xl border border-stoneborder bg-ivory py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-skyaccent"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as "all" | PlaceCategory)}
                className="rounded-xl border border-stoneborder bg-ivory px-3 py-2 text-xs font-medium text-ink outline-none focus:border-skyaccent"
              >
                <option value="all">Semua Kategori</option>
                {PLACE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={regencyFilter}
                onChange={(e) => setRegencyFilter(e.target.value as "all" | KalselRegency)}
                className="rounded-xl border border-stoneborder bg-ivory px-3 py-2 text-xs font-medium text-ink outline-none focus:border-skyaccent"
              >
                <option value="all">Semua 13 Kab/Kota</option>
                {KALSEL_REGENCIES.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-xl border border-stoneborder bg-ivory px-3 py-2 text-xs font-medium text-ink outline-none focus:border-skyaccent"
              >
                <option value="newest">Urutkan: Terbaru</option>
                <option value="nearest">Urutkan: Terdekat</option>
                <option value="name">Urutkan: A–Z</option>
              </select>
            </div>

            <div className="flex items-center justify-between text-[11px] text-mutedink">
              <span className="inline-flex items-center gap-1">
                <Filter className="h-3 w-3" />
                Jarak dihitung dari {hasLiveGps ? "lokasi GPS kamu" : "pusat Kota Banjarmasin"}
              </span>
              {!hasLiveGps && (
                <button
                  type="button"
                  onClick={requestGps}
                  className="inline-flex items-center gap-1 font-semibold text-skyaccent hover:underline"
                >
                  <LocateFixed className="h-3 w-3" /> Aktifkan GPS
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* Konten Berdasarkan Tab Aktif */}
      {viewMode === "progress" ? (
        <KalselProgressPanel
          places={places}
          onFilterRegency={(reg) => {
            setRegencyFilter(reg);
            setStatusFilter("all");
            setViewMode("grid");
          }}
        />
      ) : viewMode === "memories" ? (
        <MemoriesPolaroidGrid
          places={places}
          memories={memories}
          onEditMemory={(place) => setMemoryTargetPlace(place)}
          onSelectPlace={(place) => setSelectedPlace(place)}
        />
      ) : viewMode === "map" ? (
        <KalselMap
          places={filteredPlaces}
          origin={origin}
          hasLiveGps={hasLiveGps}
          onRequestGps={requestGps}
          onSelectPlace={(p) => setSelectedPlace(p)}
        />
      ) : filteredPlaces.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stoneborder bg-white p-10 text-center">
          <p className="text-sm font-medium text-mutedink">
            Tidak ada tempat yang cocok dengan filter saat ini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlaces.map((place) => {
            const distKm = calculateDistanceKm(origin, { lat: place.lat, lng: place.lng });
            const mapsUrl = buildGoogleMapsDirectionUrl(place.lat, place.lng, place.name);

            return (
              <article
                key={place.id}
                onClick={() => setSelectedPlace(place)}
                className="group cursor-pointer overflow-hidden rounded-3xl border border-stoneborder bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative h-44 w-full bg-ivory">
                  {place.auto_photos.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={place.auto_photos[0]}
                      alt={place.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-mutedink">
                      Foto belum tersedia
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => handleQuickToggleStatus(e, place)}
                    title="Klik untuk ubah status"
                    className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm transition hover:opacity-90 ${
                      place.status === "visited"
                        ? "bg-visited text-white"
                        : "bg-wishlist text-white"
                    }`}
                  >
                    {place.status === "visited" ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Terlaksana
                      </>
                    ) : (
                      <>
                        <Clock className="h-3 w-3" /> Wishlist
                      </>
                    )}
                  </button>

                  {place.auto_photos.length > 1 && (
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {place.auto_photos.length} foto
                    </span>
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-skyaccent">{place.category}</span>
                    <span className="truncate text-mutedink">{place.regency}</span>
                  </div>
                  <h3 className="mt-1 truncate text-base font-bold text-ink">{place.name}</h3>
                  {place.address && (
                    <p className="mt-1 flex items-start gap-1 text-xs text-mutedink line-clamp-1">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {place.address}
                    </p>
                  )}

                  {place.wishlist_note && (
                    <p className="mt-2 line-clamp-2 rounded-xl bg-ivory px-3 py-2 text-xs text-ink">
                      “{place.wishlist_note}”
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-stoneborder pt-3">
                    <span className="text-[11px] font-semibold text-mutedink">
                      {formatDistanceKm(distKm)} • {estimateTravelTime(distKm)}
                    </span>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-skyaccent transition hover:bg-sky-100"
                    >
                      <Navigation className="h-3 w-3" /> Rute
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Detail Tempat */}
      {selectedPlace && (
        <PlaceDetailModal
          place={selectedPlace}
          origin={origin}
          hasLiveGps={hasLiveGps}
          onClose={() => setSelectedPlace(null)}
          onUpdated={(updated) => {
            setPlaces((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            setSelectedPlace(updated);
          }}
          onDeleted={(deletedId) => {
            setPlaces((prev) => prev.filter((p) => p.id !== deletedId));
            setMemories((prev) => prev.filter((m) => m.place_id !== deletedId));
            setSelectedPlace(null);
          }}
          onOpenMemory={(place) => setMemoryTargetPlace(place)}
        />
      )}

      {/* Modal Jurnal Kenangan Polaroid */}
      {memoryTargetPlace && (
        <MemoryModal
          place={memoryTargetPlace}
          existingMemory={memoryMap.get(memoryTargetPlace.id)}
          onClose={() => setMemoryTargetPlace(null)}
          onSaved={async () => {
            await loadAll();
          }}
        />
      )}
    </div>
  );
}
