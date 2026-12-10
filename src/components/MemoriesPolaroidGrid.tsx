"use client";

import { Calendar, Edit3, Heart, Star } from "lucide-react";
import type { MemoryRecord, PlaceRecord } from "@/types/place";

interface MemoriesPolaroidGridProps {
  places: PlaceRecord[];
  memories: MemoryRecord[];
  onEditMemory: (place: PlaceRecord) => void;
  onSelectPlace: (place: PlaceRecord) => void;
}

export function MemoriesPolaroidGrid({
  places,
  memories,
  onEditMemory,
  onSelectPlace,
}: MemoriesPolaroidGridProps) {
  const visitedPlaces = places.filter((p) => p.status === "visited");
  const memoryByPlaceId = new Map(memories.map((m) => [m.place_id, m]));

  if (visitedPlaces.length === 0) {
    return (
      <div className="game-card rounded-3xl p-10 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-visited">
          <Heart className="h-6 w-6" />
        </div>
        <h3 className="font-game text-lg font-bold text-ink">Album Kenangan Masih Kosong</h3>
        <p className="mx-auto mt-1 max-w-md text-xs font-medium text-mutedink">
          Selesaikan satu misi destinasi dan tandai sebagai Terlaksana untuk mencetak kartu Polaroid pertama kalian!
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {visitedPlaces.map((place, idx) => {
        const mem = memoryByPlaceId.get(place.id);
        const mainPhoto = mem?.couple_photos[0] || place.auto_photos[0];
        const tiltClass = idx % 2 === 0 ? "hover:-rotate-1" : "hover:rotate-1";

        return (
          <div
            key={place.id}
            onClick={() => onSelectPlace(place)}
            className={`game-card relative cursor-pointer rounded-3xl p-3.5 pb-5 transition duration-300 hover:-translate-y-1 ${tiltClass}`}
          >
            {/* Washi Tape Dekoratif di Atas Polaroid */}
            <div className="pointer-events-none absolute -top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 -rotate-2 rounded-sm bg-amber-200/80 shadow-sm" />

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-stoneborder bg-ivory">
              {mainPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mainPhoto}
                  alt={place.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs font-semibold text-mutedink">
                  Belum ada foto
                </div>
              )}
              {mem && mem.couple_photos.length > 1 && (
                <span className="absolute bottom-2 right-2 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  +{mem.couple_photos.length} foto
                </span>
              )}
            </div>

            <div className="mt-3 px-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-handwriting truncate text-3xl leading-tight text-ink">
                    {place.name}
                  </h3>
                  <p className="text-[11px] font-bold text-skyaccent">
                    {place.regency}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditMemory(place);
                  }}
                  className="game-btn inline-flex shrink-0 items-center gap-1 rounded-xl border-2 border-stoneborder bg-ivory px-2.5 py-1.5 text-[11px] font-bold text-ink shadow-game-btn-soft hover:border-skyaccent"
                >
                  <Edit3 className="h-3 w-3" />
                  {mem ? "Edit" : "Isi Jurnal"}
                </button>
              </div>

              {mem ? (
                <div className="mt-3 space-y-2 border-t-2 border-dashed border-stoneborder pt-2.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-mutedink">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {mem.visited_at}
                    </span>
                    <span className="inline-flex items-center gap-2 font-bold text-ink">
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-50 px-1.5 py-0.5">
                        W {mem.rating_wili ?? 5}
                        <Star className="h-3 w-3 fill-wishlist text-wishlist" />
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-50 px-1.5 py-0.5">
                        E {mem.rating_ebyy ?? 5}
                        <Star className="h-3 w-3 fill-wishlist text-wishlist" />
                      </span>
                    </span>
                  </div>
                  {mem.journal_note && (
                    <p className="line-clamp-3 rounded-xl bg-ivory px-3 py-2 text-xs italic text-ink">
                      “{mem.journal_note}”
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-3 border-t-2 border-dashed border-stoneborder pt-2.5 text-xs font-medium text-mutedink">
                  Ketuk “Isi Jurnal” untuk menambah foto berdua & rating (+50 XP).
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
