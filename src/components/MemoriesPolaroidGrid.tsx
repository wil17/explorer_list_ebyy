"use client";

import { Calendar, Edit3, Star } from "lucide-react";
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
      <div className="rounded-3xl border border-dashed border-stoneborder bg-white p-10 text-center">
        <p className="text-sm font-medium text-mutedink">
          Belum ada tempat yang berstatus Terlaksana. Tandai satu destinasi sebagai Terlaksana untuk membuat kartu kenangan Polaroid pertama kalian!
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
            className={`cursor-pointer rounded-2xl border border-stoneborder bg-white p-3.5 pb-5 shadow-md transition duration-300 ${tiltClass}`}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-ivory">
              {mainPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mainPhoto}
                  alt={place.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-mutedink">
                  Belum ada foto
                </div>
              )}
              {mem && mem.couple_photos.length > 1 && (
                <span className="absolute bottom-2 right-2 rounded-full bg-slate-900/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                  +{mem.couple_photos.length} kenangan
                </span>
              )}
            </div>

            <div className="mt-3 px-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-handwriting text-2xl leading-tight text-ink">
                    {place.name}
                  </h3>
                  <p className="text-[11px] font-semibold text-skyaccent">
                    {place.regency}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditMemory(place);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-stoneborder bg-ivory px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-skyaccent"
                >
                  <Edit3 className="h-3 w-3" />
                  {mem ? "Edit" : "Isi Jurnal"}
                </button>
              </div>

              {mem ? (
                <div className="mt-2.5 space-y-2 border-t border-stoneborder pt-2.5">
                  <div className="flex items-center justify-between text-[11px] text-mutedink">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {mem.visited_at}
                    </span>
                    <span className="inline-flex items-center gap-2 font-semibold text-ink">
                      <span className="inline-flex items-center gap-0.5">
                        Wili {mem.rating_wili ?? 5}
                        <Star className="h-3 w-3 fill-wishlist text-wishlist" />
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        Ebyy {mem.rating_ebyy ?? 5}
                        <Star className="h-3 w-3 fill-wishlist text-wishlist" />
                      </span>
                    </span>
                  </div>
                  {mem.journal_note && (
                    <p className="line-clamp-3 text-xs italic text-ink">
                      “{mem.journal_note}”
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2.5 border-t border-stoneborder pt-2.5 text-xs text-mutedink">
                  Klik “Isi Jurnal” untuk tambah tanggal, rating berdua & foto kenangan.
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
