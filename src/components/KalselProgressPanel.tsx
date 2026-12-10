"use client";

import { Award, CheckCircle2, Compass, Lock, MapPin, Sparkles, Trophy } from "lucide-react";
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
  reward: string;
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
      reward: "+100 XP",
      unlocked: visitedPlaces.length >= 1,
    },
    {
      id: "seribu_sungai",
      title: "Kota Seribu Sungai",
      desc: "Jelajahi Kota Banjarmasin",
      reward: "Lencana Sungai",
      unlocked: visitedRegencySet.has("Kota Banjarmasin"),
    },
    {
      id: "idaman",
      title: "Kota Idaman",
      desc: "Jelajahi Kota Banjarbaru",
      reward: "Lencana Idaman",
      unlocked: visitedRegencySet.has("Kota Banjarbaru"),
    },
    {
      id: "meratus",
      title: "Penakluk Meratus",
      desc: "Banjar, HSS, HST, Balangan, atau Tabalong",
      reward: "Lencana Gunung",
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
      desc: "Tanah Laut, Tanah Bumbu, atau Kotabaru",
      reward: "Lencana Ombak",
      unlocked: [
        "Kabupaten Tanah Laut",
        "Kabupaten Tanah Bumbu",
        "Kabupaten Kotabaru",
      ].some((r) => visitedRegencySet.has(r as KalselRegency)),
    },
    {
      id: "master_kalsel",
      title: "Legenda Banua",
      desc: "Tuntaskan 13/13 Kab & Kota Kalsel",
      reward: "Mahkota Kalsel",
      unlocked: visitedCount === KALSEL_REGENCIES.length,
    },
  ];

  const unlockedBadges = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Banner Peta Penaklukan */}
      <div className="game-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-sky-200 bg-sky-50 text-skyaccent">
              <Compass className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-game text-xl font-bold text-ink">
                Misi 13 Wilayah Kalimantan Selatan
              </h2>
              <p className="text-xs font-medium text-mutedink">
                Tandai minimal 1 tempat sebagai Terlaksana untuk membuka segel wilayah
              </p>
            </div>
          </div>
          <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/70 px-4 py-2 text-right">
            <span className="font-game text-2xl font-bold text-skyaccent">{pct}%</span>
            <p className="text-[11px] font-bold text-ink">
              {visitedCount} / 13 Terbuka
            </p>
          </div>
        </div>

        <div className="relative mt-4 h-4 w-full overflow-hidden rounded-full border-2 border-stoneborder bg-cream">
          <div
            className="xp-shimmer relative h-full rounded-full bg-gradient-to-r from-skyaccent via-teal-400 to-visited transition-all duration-500"
            style={{ width: `${Math.max(pct, 3)}%` }}
          />
        </div>
      </div>

      {/* Koleksi Trophy & Badge */}
      <div className="game-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-game flex items-center gap-2 text-lg font-bold text-ink">
            <Trophy className="h-5 w-5 text-wishlist" />
            Lencana Petualang ({unlockedBadges}/{badges.length})
          </h3>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">
            Koleksi Berdua
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`relative rounded-2xl border-2 p-4 transition ${
                badge.unlocked
                  ? "border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50/40 shadow-sm"
                  : "border-stoneborder bg-ivory/80 opacity-75"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 ${
                      badge.unlocked
                        ? "border-emerald-300 bg-visited text-white"
                        : "border-stoneborder bg-white text-mutedink"
                    }`}
                  >
                    {badge.unlocked ? (
                      <Award className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <p className="font-game text-sm font-bold text-ink">{badge.title}</p>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-skyaccent">
                      <Sparkles className="h-2.5 w-2.5" /> {badge.reward}
                    </span>
                  </div>
                </div>
                {badge.unlocked && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-visited" />
                )}
              </div>
              <p className="mt-2.5 text-xs font-medium text-mutedink">{badge.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Checklist 13 Wilayah */}
      <div className="game-card rounded-3xl p-5 sm:p-6">
        <h3 className="font-game mb-4 text-lg font-bold text-ink">
          Peta Wilayah 13 Kabupaten & Kota
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KALSEL_REGENCIES.map((reg, index) => {
            const totalInReg = places.filter((p) => p.regency === reg).length;
            const visitedInReg = visitedPlaces.filter((p) => p.regency === reg).length;
            const isUnlocked = visitedInReg > 0;

            return (
              <button
                key={reg}
                type="button"
                onClick={() => onFilterRegency(reg)}
                className={`game-btn flex items-center justify-between rounded-2xl border-2 p-3.5 text-left transition ${
                  isUnlocked
                    ? "border-emerald-300 bg-emerald-50/50 shadow-game-btn-soft"
                    : "border-stoneborder bg-ivory shadow-game-btn-soft hover:border-skyaccent"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`font-game flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                      isUnlocked
                        ? "bg-visited text-white"
                        : "border border-stoneborder bg-white text-mutedink"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{reg}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-mutedink">
                      {visitedInReg} selesai • {totalInReg} misi
                    </p>
                  </div>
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
