import type { MemoryRecord, PlaceRecord } from "@/types/place";

export interface ExplorerStats {
  xp: number;
  level: number;
  rankTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
  levelPct: number;
  wishlistCount: number;
  visitedCount: number;
  visitedRegencies: number;
  memoriesCount: number;
}

const RANKS = [
  { minLevel: 1, title: "Pemula Banua" },
  { minLevel: 2, title: "Pengelana Sungai" },
  { minLevel: 3, title: "Pemburu Senja" },
  { minLevel: 5, title: "Penakluk Meratus" },
  { minLevel: 8, title: "Legenda Kalsel" },
];

export function computeExplorerStats(
  places: PlaceRecord[],
  memories: MemoryRecord[]
): ExplorerStats {
  const wishlistCount = places.filter((p) => p.status === "wishlist").length;
  const visitedPlaces = places.filter((p) => p.status === "visited");
  const visitedCount = visitedPlaces.length;
  const visitedRegencies = new Set(visitedPlaces.map((p) => p.regency)).size;
  const memoriesCount = memories.length;

  const xp =
    wishlistCount * 25 +
    visitedCount * 100 +
    visitedRegencies * 150 +
    memoriesCount * 50;

  const xpPerLevel = 250;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const currentLevelXp = xp % xpPerLevel;
  const nextLevelXp = xpPerLevel;
  const levelPct = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));

  let rankTitle = RANKS[0].title;
  for (const r of RANKS) {
    if (level >= r.minLevel) rankTitle = r.title;
  }

  return {
    xp,
    level,
    rankTitle,
    currentLevelXp,
    nextLevelXp,
    levelPct,
    wishlistCount,
    visitedCount,
    visitedRegencies,
    memoriesCount,
  };
}
