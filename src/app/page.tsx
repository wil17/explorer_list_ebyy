"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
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
  Zap,
} from "lucide-react";
import { KalselProgressPanel } from "@/components/KalselProgressPanel";
import { MemoriesPolaroidGrid } from "@/components/MemoriesPolaroidGrid";
import { MemoryModal } from "@/components/MemoryModal";
import { PinGate } from "@/components/PinGate";
import { PlaceDetailModal } from "@/components/PlaceDetailModal";
import { computeExplorerStats } from "@/lib/gamification";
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
      <div className="game-card flex h-[420px] items-center justify-center rounded-3xl text-sm font-semibold text-mutedink">
        Memuat Peta Petualangan Kalimantan Selatan...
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

  // Form Tambah Tempat
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [addMode, setAddMode] = useState<AddMode>("search");
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<PlaceSearchCandidate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory>("Cafe");
  const [wishlistNote, setWishlistNote] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Input Manual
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

  const stats = useMemo(
    () => computeExplorerStats(places, memories),
    [places, memories]
  );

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
        setFeedback("Tempat tidak ditemukan. Coba mode 'Input Manual' di kanan atas form!");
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
      setFeedback(`Misi baru "${candidate.name}" ditambahkan (+25 XP)!`);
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
      setFeedback(`Misi baru "${data.place?.name}" ditambahkan (+25 XP)!`);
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm font-bold text-mutedink">
        <div className="flex h-12 w-12 animate-bounce items-center justify-center rounded-2xl border-2 border-amber-200 bg-amber-50 text-wishlist">
          <Compass className="h-6 w-6" />
        </div>
        Memuat Dunia Eksplorasi...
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

  const navItems: Array<{
    id: ViewMode;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: "grid",
      label: "Papan Misi",
      mobileLabel: "Misi",
      icon: <LayoutGrid className="h-4 w-4" />,
      badge: filteredPlaces.length,
    },
    {
      id: "map",
      label: "Peta Kalsel",
      mobileLabel: "Peta",
      icon: <MapIcon className="h-4 w-4" />,
    },
    {
      id: "memories",
      label: "Album Kenangan",
      mobileLabel: "Album",
      icon: <Heart className="h-4 w-4 text-visited" />,
      badge: stats.visitedCount,
    },
    {
      id: "progress",
      label: "13 Kab/Kota",
      mobileLabel: "Kalsel",
      icon: <Award className="h-4 w-4 text-wishlist" />,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-3.5 pb-28 pt-4 sm:px-6 sm:pt-6 md:pb-14">
      {/* GAME HUD HEADER */}
      <header className="game-card mb-5 rounded-[1.75rem] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Kiri: Karakter, Judul & Level */}
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-100 via-yellow-50 to-sky-100 p-2.5 shadow-sm">
              <Compass className="h-7 w-7 text-amber-500" />
              <span className="font-game absolute -bottom-1.5 -right-1.5 rounded-lg border-2 border-white bg-skyaccent px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
                Lv.{stats.level}
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-skyaccent">
                  <Sparkles className="h-3 w-3" /> {stats.rankTitle}
                </span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  Player: {actor}
                </span>
              </div>
              <h1 className="font-game mt-1 text-xl font-bold tracking-tight text-ink sm:text-2xl">
                Explorer List With Ebyy
              </h1>
            </div>
          </div>

          {/* Kanan: Tombol Tambah Misi & Kunci */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddPanel((v) => !v)}
              className="game-btn font-game inline-flex items-center gap-1.5 rounded-2xl border-2 border-sky-600 bg-skyaccent px-4 py-2.5 text-xs font-bold text-white shadow-game-btn-sky sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              {showAddPanel ? "Tutup Form" : "Misi Baru"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Kunci sesi"
              className="game-btn inline-flex items-center justify-center rounded-2xl border-2 border-stoneborder bg-ivory p-2.5 text-mutedink shadow-game-btn-soft hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* XP BAR & MINI STAT PILLS */}
        <div className="mt-4 grid gap-3 border-t-2 border-dashed border-stoneborder pt-3.5 md:grid-cols-12 md:items-center">
          <div className="md:col-span-6">
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-ink">
                <Zap className="h-3.5 w-3.5 fill-wishlist text-wishlist" />
                {stats.xp} XP Petualangan
              </span>
              <span className="text-mutedink">
                {stats.currentLevelXp} / {stats.nextLevelXp} XP ke Lv.{stats.level + 1}
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full border border-stoneborder bg-cream">
              <div
                className="xp-shimmer relative h-full rounded-full bg-gradient-to-r from-wishlist via-amber-400 to-visited transition-all duration-500"
                style={{ width: `${Math.max(stats.levelPct, 6)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 md:col-span-6">
            <button
              type="button"
              onClick={() => {
                setStatusFilter("wishlist");
                setViewMode("grid");
              }}
              className="game-btn rounded-2xl border-2 border-amber-200/80 bg-amber-50/70 px-3 py-2 text-left shadow-game-btn-soft"
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">Misi Aktif</p>
              <p className="font-game text-lg font-bold leading-tight text-amber-600">{stats.wishlistCount}</p>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("memories")}
              className="game-btn rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-left shadow-game-btn-soft"
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Selesai</p>
              <p className="font-game text-lg font-bold leading-tight text-visited">{stats.visitedCount}</p>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("progress")}
              className="game-btn rounded-2xl border-2 border-sky-200/80 bg-sky-50/70 px-3 py-2 text-left shadow-game-btn-soft"
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">Wilayah</p>
              <p className="font-game text-lg font-bold leading-tight text-skyaccent">
                {stats.visitedRegencies}<span className="text-xs text-mutedink">/13</span>
              </p>
            </button>
          </div>
        </div>
      </header>

      {/* PANEL TAMBAH MISI BARU */}
      {(showAddPanel || places.length === 0) && (
        <section className="game-card mb-5 rounded-3xl p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-game text-lg font-bold text-ink">
              Tambah Misi Destinasi Kalsel
            </h2>
            <div className="inline-flex rounded-2xl border-2 border-stoneborder bg-ivory p-1">
              <button
                type="button"
                onClick={() => setAddMode("search")}
                className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                  addMode === "search" ? "bg-white text-ink shadow-sm" : "text-mutedink"
                }`}
              >
                Cari Otomatis
              </button>
              <button
                type="button"
                onClick={() => setAddMode("manual")}
                className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                  addMode === "manual" ? "bg-white text-ink shadow-sm" : "text-mutedink"
                }`}
              >
                Input Manual
              </button>
            </div>
          </div>

          {addMode === "search" ? (
            <>
              <form onSubmit={handleSearch} className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mutedink" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari cafe, pantai, bukit... (mis: Bukit Matang Kaladan)"
                    className="w-full rounded-2xl border-2 border-stoneborder bg-ivory py-2.5 pl-10 pr-4 text-sm font-medium text-ink outline-none focus:border-skyaccent"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="game-btn font-game inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-ink px-5 py-2.5 text-sm font-bold text-white shadow-game-btn-ink disabled:opacity-50"
                >
                  {searching ? "Mencari..." : "Cari Tempat"}
                </button>
              </form>

              {candidates.length > 0 && (
                <div className="mt-4 space-y-3 border-t-2 border-dashed border-stoneborder pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-mutedink">Kategori:</span>
                    {PLACE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`game-btn rounded-full border-2 px-3 py-1 text-xs font-bold transition ${
                          selectedCategory === cat
                            ? "border-sky-600 bg-skyaccent text-white"
                            : "border-stoneborder bg-ivory text-mutedink hover:text-ink"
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
                    className="w-full rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                  />

                  <div className="grid gap-2.5">
                    {candidates.map((c) => (
                      <div
                        key={c.googlePlaceId}
                        className="flex items-center justify-between gap-3 rounded-2xl border-2 border-stoneborder bg-ivory p-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {c.thumbnailUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={c.thumbnailUrl}
                              alt={c.name}
                              className="h-12 w-12 shrink-0 rounded-xl border border-stoneborder object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">{c.name}</p>
                            <p className="truncate text-xs text-mutedink">{c.address}</p>
                            <p className="mt-0.5 text-[11px] font-bold text-skyaccent">
                              {c.suggestedRegency} • Auto-Photo +25 XP
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={savingId === c.googlePlaceId}
                          onClick={() => handleSavePlace(c)}
                          className="game-btn font-game inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-emerald-600 bg-visited px-3.5 py-2 text-xs font-bold text-white shadow-game-btn-emerald disabled:opacity-50"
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
                  className="rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <select
                  value={manualRegency}
                  onChange={(e) => setManualRegency(e.target.value as KalselRegency)}
                  className="rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2.5 text-sm font-semibold text-ink outline-none focus:border-skyaccent"
                >
                  {KALSEL_REGENCIES.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-mutedink">Kategori:</span>
                {PLACE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full border-2 px-3 py-1 text-xs font-bold transition ${
                      selectedCategory === cat
                        ? "border-sky-600 bg-skyaccent text-white"
                        : "border-stoneborder bg-ivory text-mutedink hover:text-ink"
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
                  className="rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <input
                  type="text"
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  placeholder="Latitude"
                  className="rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    placeholder="Longitude"
                    className="min-w-0 flex-1 rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      requestGps();
                      setManualLat(String(origin.lat));
                      setManualLng(String(origin.lng));
                    }}
                    title="Pakai koordinat GPS saat ini"
                    className="game-btn rounded-2xl border-2 border-stoneborder bg-white px-3 text-skyaccent shadow-game-btn-soft"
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
                  className="rounded-2xl border-2 border-stoneborder bg-ivory px-4 py-2 text-sm text-ink outline-none focus:border-skyaccent"
                />
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stoneborder bg-ivory px-4 py-2 text-xs font-bold text-skyaccent hover:border-skyaccent">
                  <Camera className="h-4 w-4" />
                  {manualFiles.length > 0
                    ? `${manualFiles.length} foto siap diunggah`
                    : "Upload foto sendiri (opsional)"}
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
                className="game-btn font-game w-full rounded-2xl border-2 border-emerald-600 bg-visited py-2.5 text-sm font-bold text-white shadow-game-btn-emerald disabled:opacity-50"
              >
                {savingManual ? "Menyimpan..." : "Simpan Misi Manual (+25 XP)"}
              </button>
            </form>
          )}

          {feedback && (
            <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-xs font-bold text-skyaccent">
              {feedback}
            </p>
          )}
        </section>
      )}

      {/* NAVIGASI DESKTOP/TABLET + FILTER */}
      <section className="game-card mb-5 space-y-3 rounded-3xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tab Desktop & Tablet (Mobile pakai Bottom Dock) */}
          <div className="hidden flex-wrap gap-1.5 rounded-2xl border-2 border-stoneborder bg-ivory p-1 md:flex">
            {navItems.map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-white text-ink shadow-sm"
                      : "text-mutedink hover:text-ink"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {typeof tab.badge === "number" && (
                    <span className="rounded-full bg-cream px-1.5 py-0.5 text-[10px] font-extrabold text-ink">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Status Filter Pill */}
          {(viewMode === "grid" || viewMode === "map") && (
            <div className="flex w-full items-center justify-between gap-2 md:w-auto">
              <span className="font-game text-sm font-bold text-ink md:hidden">
                {viewMode === "grid" ? "Papan Misi" : "Peta Kalsel"}
              </span>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "Semua" },
                    { id: "wishlist", label: "Misi Aktif" },
                    { id: "visited", label: "Selesai" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    className={`rounded-full border-2 px-3 py-1 text-xs font-bold transition ${
                      statusFilter === item.id
                        ? "border-slate-900 bg-ink text-white"
                        : "border-stoneborder bg-ivory text-mutedink hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {(viewMode === "grid" || viewMode === "map") && (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mutedink" />
                <input
                  type="text"
                  value={listKeyword}
                  onChange={(e) => setListKeyword(e.target.value)}
                  placeholder="Cari di papan misi..."
                  className="w-full rounded-xl border-2 border-stoneborder bg-ivory py-2 pl-8 pr-3 text-xs font-medium text-ink outline-none focus:border-skyaccent"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as "all" | PlaceCategory)}
                className="rounded-xl border-2 border-stoneborder bg-ivory px-3 py-2 text-xs font-bold text-ink outline-none focus:border-skyaccent"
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
                className="rounded-xl border-2 border-stoneborder bg-ivory px-3 py-2 text-xs font-bold text-ink outline-none focus:border-skyaccent"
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
                className="rounded-xl border-2 border-stoneborder bg-ivory px-3 py-2 text-xs font-bold text-ink outline-none focus:border-skyaccent"
              >
                <option value="newest">Urutkan: Terbaru</option>
                <option value="nearest">Urutkan: Terdekat</option>
                <option value="name">Urutkan: A–Z</option>
              </select>
            </div>

            <div className="flex items-center justify-between text-[11px] font-semibold text-mutedink">
              <span className="inline-flex items-center gap-1">
                <Filter className="h-3 w-3" />
                Radar jarak dari {hasLiveGps ? "GPS kamu" : "pusat Banjarmasin"}
              </span>
              {!hasLiveGps && (
                <button
                  type="button"
                  onClick={requestGps}
                  className="inline-flex items-center gap-1 font-bold text-skyaccent hover:underline"
                >
                  <LocateFixed className="h-3 w-3" /> Aktifkan GPS
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* KONTEN UTAMA */}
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
        <div className="game-card rounded-3xl p-10 text-center">
          <p className="font-game text-base font-bold text-ink">Belum Ada Misi di Sini</p>
          <p className="mt-1 text-xs font-medium text-mutedink">
            Coba ubah filter atau klik tombol “Misi Baru” di atas untuk menambah destinasi Kalsel.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlaces.map((place) => {
            const distKm = calculateDistanceKm(origin, { lat: place.lat, lng: place.lng });
            const mapsUrl = buildGoogleMapsDirectionUrl(place.lat, place.lng, place.name);
            const isVisited = place.status === "visited";

            return (
              <article
                key={place.id}
                onClick={() => setSelectedPlace(place)}
                className="game-card group cursor-pointer overflow-hidden rounded-[1.75rem] transition duration-200 hover:-translate-y-1 hover:shadow-game-card-hover"
              >
                <div className="relative h-48 w-full overflow-hidden bg-cream">
                  {place.auto_photos.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={place.auto_photos[0]}
                      alt={place.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs font-semibold text-mutedink">
                      Foto belum tersedia
                    </div>
                  )}

                  {/* Gradient halus biar badge selalu kontras HD */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900/45 to-transparent" />

                  {/* Quick Toggle Status Quest */}
                  <button
                    type="button"
                    onClick={(e) => handleQuickToggleStatus(e, place)}
                    title="Ketuk untuk ubah status misi"
                    className={`game-btn absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border-2 border-white px-3 py-1 text-[11px] font-extrabold text-white shadow-md ${
                      isVisited ? "bg-visited" : "bg-wishlist"
                    }`}
                  >
                    {isVisited ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Misi Selesai
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" /> Misi Aktif
                      </>
                    )}
                  </button>

                  {/* XP Reward Chip */}
                  <span className="absolute right-3 top-3 rounded-full border border-white/60 bg-slate-900/65 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 backdrop-blur-sm">
                    {isVisited ? "★ +100 XP" : "+100 XP"}
                  </span>

                  {/* Jumlah foto & Kategori di bawah gambar */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
                    <span className="rounded-lg bg-white/95 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-skyaccent shadow-sm">
                      {place.category}
                    </span>
                    {place.auto_photos.length > 1 && (
                      <span className="rounded-lg bg-slate-900/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                        {place.auto_photos.length} foto
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4">
                  <p className="text-[11px] font-bold text-mutedink">{place.regency}</p>
                  <h3 className="font-game mt-0.5 truncate text-lg font-bold text-ink">
                    {place.name}
                  </h3>
                  {place.address && (
                    <p className="mt-1 flex items-start gap-1 text-xs font-medium text-mutedink line-clamp-1">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-skyaccent" />
                      {place.address}
                    </p>
                  )}

                  {place.wishlist_note && (
                    <p className="mt-2.5 line-clamp-2 rounded-2xl border border-stoneborder bg-ivory px-3 py-2 text-xs font-medium text-ink">
                      “{place.wishlist_note}”
                    </p>
                  )}

                  <div className="mt-3.5 flex items-center justify-between border-t-2 border-dashed border-stoneborder pt-3">
                    <span className="text-[11px] font-bold text-mutedink">
                      {formatDistanceKm(distKm)} • {estimateTravelTime(distKm)}
                    </span>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="game-btn inline-flex items-center gap-1 rounded-xl border-2 border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-extrabold text-sky-700 shadow-game-btn-soft hover:bg-sky-100"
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

      {/* MOBILE FLOATING GAME DOCK (Android & iPhone dengan safe-area) */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t-2 border-stoneborder bg-white/95 px-3 pt-2 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5">
          {navItems.map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`game-btn relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-bold transition ${
                  active
                    ? "border-2 border-sky-200 bg-sky-50 text-sky-700 shadow-game-btn-soft"
                    : "border-2 border-transparent text-mutedink"
                }`}
              >
                {tab.icon}
                <span>{tab.mobileLabel}</span>
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <span className="absolute right-2 top-1 rounded-full bg-ink px-1.5 text-[9px] font-extrabold text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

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
