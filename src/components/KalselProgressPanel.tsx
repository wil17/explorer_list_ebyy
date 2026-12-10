"use client";

import { Award, CheckCircle2, MapPin } from "lucide-react";
import { KALSEL_REGENCIES, type KalselRegency } from "@/lib/kalsel";
import type { PlaceRecord } from "@/types/place";

interface KalselProgressPanelProps {
  places: PlaceRecord[];
  onFilterRegency: (regency: KalselRegency) => void;
}

interface ExplorerBadge {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

export function KalselProgressPanel({ places, onFilterRegency }: KalselProgressPanelProps) {
  const visitedPlaces = places.filter((p) => p.status === "visited");
  const visitedRegencySet = new Set(visitedPlaces.map((p) => p.regency));
  const visitedCount = visitedRegencySet.size;
  const pct = Math.round((visitedCount / KALSEL_REGENCIES.length) * 100);

  const badges: ExplorerBadge[] = [
    {
      id: "first_step",
      title: "Langkah Pertama",
      desc: "Selesaikan 1 destinasi pertama",
      unlocked: visitedPlaces.length >= 1,
    },
    {
      id: "seribu_sungai",
      title: "Kota Seribu Sungai",
      desc: "Jelajahi Kota Banjarmasin",
      unlocked: visitedRegencySet.has("Kota Banjarmasin"),
    },
    {
      id: "idaman",
      title: "Kota Idaman",
      desc: "Jelajahi Kota Banjarbaru",
      unlocked: visitedRegencySet.has("Kota Banjarbaru"),
    },
    {
      id: "meratus",
      title: "Penakluk Meratus",
      desc: "Kunjungi Banjar, HSS, HST, Balangan, atau Tabalong",
      unlocked: [
        "Kabupaten Banjar",
        "Kabupaten Hulu Sungai Selatan",
        "Kabupaten Hulu Sungai Tengah",
        "Kabupaten Balangan",
        "Kabupaten Tabalong",
      ].some((r) => visitedRegencySet.has(r as KalselRegency)),
    },
    {
      id: "pesisir",
      title: "Pesisir Selatan",
      desc: "Kunjungi Tanah Laut, Tanah Bumbu, atau Kotabaru",
      unlocked: [
        "Kabupaten Tanah Laut",
        "Kabupaten Tanah Bumbu",
        "Kabupaten Kotabaru",
      ].some((r) => visitedRegencySet.has(r as KalselRegency)),
    },
    {
      id: "master_kalsel",
      title: "Penjelajah Sejati",
      desc: "Tuntaskan 13/13 Kab & Kota Kalsel",
      unlocked: visitedCount === KALSEL_REGENCIES.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Kartu Progress Utama */}
      <div className="rounded-3xl border border-stoneborder bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Progress Explorer Kalimantan Selatan
            </h2>
            <p className="mt-0.5 text-xs text-mutedink">
              Wilayah otomatis menyala saat minimal 1 tempat di sana berstatus Terlaksana
            </p>
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold text-skyaccent">{pct}%</span>
            <p className="text-xs font-semibold text-mutedink">
              {visitedCount} dari 13 Kab/Kota
            </p>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-ivory">
          <div
            className="h-full rounded-full bg-gradient-to-r from-skyaccent to-visited transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Badge Pencapaian */}
      <div className="rounded-3xl border border-stoneborder bg-white p-6 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
          <Award className="h-4 w-4 text-wishlist" />
          Badge Pencapaian Berdua
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-3.5 transition ${
                badge.unlocked
                  ? "border-emerald-200 bg-emerald-50/50"
                  : "border-stoneborder bg-ivory opacity-65"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-ink">{badge.title}</span>
                {badge.unlocked && <CheckCircle2 className="h-4 w-4 text-visited" />}
              </div>
              <p className="mt-1 text-xs text-mutedink">{badge.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Grid 13 Kabupaten/Kota */}
      <div className="rounded-3xl border border-stoneborder bg-white p-6 shadow-sm">
        <h3 className="mb-3 text-base font-bold text-ink">
          Peta Checklist 13 Kabupaten / Kota
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {KALSEL_REGENCIES.map((reg) => {
            const totalInReg = places.filter((p) => p.regency === reg).length;
            const visitedInReg = visitedPlaces.filter((p) => p.regency === reg).length;
            const isUnlocked = visitedInReg > 0;

            return (
              <button
                key={reg}
                type="button"
                onClick={() => onFilterRegency(reg)}
                className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition hover:border-skyaccent ${
                  isUnlocked
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-stoneborder bg-ivory"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{reg}</p>
                  <p className="mt-0.5 text-[11px] text-mutedink">
                    {visitedInReg} terlaksana • {totalInReg} total daftar
                  </p>
                </div>
                {isUnlocked ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-visited" />
                ) : (
                  <MapPin className="h-4 w-4 shrink-0 text-mutedink/50" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
