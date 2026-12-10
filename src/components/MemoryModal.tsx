"use client";

import { useState } from "react";
import { Camera, Heart, Star, X } from "lucide-react";
import { compressImageFile } from "@/lib/image-compress";
import type { MemoryRecord, PlaceRecord } from "@/types/place";

interface MemoryModalProps {
  place: PlaceRecord;
  existingMemory?: MemoryRecord;
  onClose: () => void;
  onSaved: (memory: MemoryRecord) => void;
}

export function MemoryModal({
  place,
  existingMemory,
  onClose,
  onSaved,
}: MemoryModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [visitedAt, setVisitedAt] = useState(existingMemory?.visited_at ?? today);
  const [ratingWili, setRatingWili] = useState(existingMemory?.rating_wili ?? 5);
  const [ratingEbyy, setRatingEbyy] = useState(existingMemory?.rating_ebyy ?? 5);
  const [journalNote, setJournalNote] = useState(existingMemory?.journal_note ?? "");
  const [existingPhotos, setExistingPhotos] = useState<string[]>(
    existingMemory?.couple_photos ?? []
  );
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;

    const compressed = await Promise.all(
      selected.slice(0, 4).map((f) => compressImageFile(f))
    );
    setNewFiles((prev) => [...prev, ...compressed].slice(0, 6));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("placeId", place.id);
      formData.append("visitedAt", visitedAt);
      formData.append("ratingWili", String(ratingWili));
      formData.append("ratingEbyy", String(ratingEbyy));
      formData.append("journalNote", journalNote);
      formData.append("existingPhotos", JSON.stringify(existingPhotos));
      newFiles.forEach((f) => formData.append("photos", f));

      const res = await fetch("/api/memories", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { memory?: MemoryRecord; error?: string };
      if (!res.ok || !data.memory) {
        setError(data.error || "Gagal menyimpan kenangan.");
        return;
      }

      onSaved(data.memory);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const renderStars = (value: number, onChange: (n: number) => void) => (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className="p-0.5 transition active:scale-90"
        >
          <Star
            className={`h-5 w-5 ${
              n <= value ? "fill-wishlist text-wishlist" : "text-stoneborder"
            }`}
          />
        </button>
      ))}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-stoneborder bg-white p-6 shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-visited">
              <Heart className="h-3.5 w-3.5 fill-visited" /> Mode Kenangan Polaroid
            </span>
            <h2 className="mt-1 text-lg font-bold text-ink">{place.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-ivory p-2 text-mutedink hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-mutedink">Tanggal Kunjungan</label>
            <input
              type="date"
              required
              value={visitedAt}
              onChange={(e) => setVisitedAt(e.target.value)}
              className="w-full rounded-2xl border border-stoneborder bg-ivory px-3.5 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-stoneborder bg-ivory p-3.5">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink">Rating Wili</p>
              {renderStars(ratingWili, setRatingWili)}
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink">Rating Ebyy</p>
              {renderStars(ratingEbyy, setRatingEbyy)}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-mutedink">
              Catatan Jurnal Singkat
            </label>
            <textarea
              rows={3}
              value={journalNote}
              onChange={(e) => setJournalNote(e.target.value)}
              placeholder="Ceritain momen paling berkesan pas ke sini bareng Ebyy..."
              className="w-full rounded-2xl border border-stoneborder bg-ivory px-3.5 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-mutedink">
              Foto Kenangan Berdua (Otomatis dikompresi)
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-stoneborder bg-ivory py-3 text-xs font-semibold text-skyaccent transition hover:border-skyaccent">
              <Camera className="h-4 w-4" />
              Pilih Foto dari Galeri HP
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {(existingPhotos.length > 0 || newFiles.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {existingPhotos.map((url, idx) => (
                  <div key={url} className="relative h-16 w-16 overflow-hidden rounded-xl border border-stoneborder">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Foto lama" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setExistingPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/70 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {newFiles.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} className="relative h-16 w-16 overflow-hidden rounded-xl border border-skyaccent">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/70 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-visited py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Mengunggah & Menyimpan..." : "Simpan Kenangan"}
          </button>
        </form>
      </div>
    </div>
  );
}
