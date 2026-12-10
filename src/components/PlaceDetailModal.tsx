"use client";

import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  MapPin,
  Navigation,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { compressImageFile } from "@/lib/image-compress";
import {
  KALSEL_REGENCIES,
  PLACE_CATEGORIES,
  type KalselRegency,
  type PlaceCategory,
  type PlaceStatus,
} from "@/lib/kalsel";
import {
  buildGoogleMapsDirectionUrl,
  calculateDistanceKm,
  estimateTravelTime,
  formatDistanceKm,
  type Coordinates,
} from "@/lib/geo";
import type { PlaceRecord } from "@/types/place";

interface PlaceDetailModalProps {
  place: PlaceRecord;
  origin: Coordinates;
  hasLiveGps: boolean;
  onClose: () => void;
  onUpdated: (updated: PlaceRecord) => void;
  onDeleted: (id: string) => void;
  onOpenMemory: (place: PlaceRecord) => void;
}

export function PlaceDetailModal({
  place,
  origin,
  hasLiveGps,
  onClose,
  onUpdated,
  onDeleted,
  onOpenMemory,
}: PlaceDetailModalProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [status, setStatus] = useState<PlaceStatus>(place.status);
  const [category, setCategory] = useState<PlaceCategory>(place.category);
  const [regency, setRegency] = useState<KalselRegency>(place.regency);
  const [note, setNote] = useState(place.wishlist_note ?? "");
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photos = place.auto_photos ?? [];
  const distanceKm = calculateDistanceKm(origin, { lat: place.lat, lng: place.lng });
  const mapsUrl = buildGoogleMapsDirectionUrl(place.lat, place.lng, place.name);

  const handleSaveChanges = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/places/${place.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          category,
          regency,
          wishlist_note: note,
        }),
      });
      const data = (await res.json()) as { place?: PlaceRecord; error?: string };
      if (!res.ok || !data.place) {
        setError(data.error || "Gagal memperbarui data.");
        return;
      }
      onUpdated(data.place);
      if (data.place.status === "visited" && place.status !== "visited") {
        onClose();
        onOpenMemory(data.place);
      } else {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const formData = new FormData();
      for (const f of files.slice(0, 3)) {
        const compressed = await compressImageFile(f);
        formData.append("photos", compressed);
      }
      const res = await fetch(`/api/places/${place.id}`, {
        method: "PATCH",
        body: formData,
      });
      const data = (await res.json()) as { place?: PlaceRecord; error?: string };
      if (!res.ok || !data.place) {
        setError(data.error || "Gagal mengunggah foto.");
        return;
      }
      onUpdated(data.place);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(`Hapus "${place.name}" dari daftar eksplorasi?`);
    if (!confirmed) return;

    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/places/${place.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Gagal menghapus tempat.");
        return;
      }
      onDeleted(place.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-stoneborder bg-white shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Galeri Foto Slider */}
        <div className="relative h-60 w-full bg-ivory sm:h-72">
          {photos.length > 0 ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[photoIdx] ?? photos[0]}
                alt={`${place.name} foto ${photoIdx + 1}`}
                className="h-full w-full object-cover"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                    aria-label="Foto sebelumnya"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-ink shadow-sm transition hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                    aria-label="Foto berikutnya"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-ink shadow-sm transition hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-slate-900/50 px-2.5 py-1">
                    {photos.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPhotoIdx(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === photoIdx ? "w-4 bg-white" : "w-1.5 bg-white/50"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-mutedink">
              Belum ada foto tersimpan
            </div>
          )}

          <label className="absolute bottom-3 left-3 inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-ink shadow-sm transition hover:bg-white">
            <Camera className="h-3.5 w-3.5 text-skyaccent" />
            {uploadingPhoto ? "Mengunggah..." : "+ Foto"}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleAddCustomPhoto}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-ink shadow-sm transition hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-ink">{place.name}</h2>
              <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-skyaccent">
                {formatDistanceKm(distanceKm)} • {estimateTravelTime(distanceKm)}
              </span>
            </div>
            {place.address && (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-mutedink">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {place.address}
              </p>
            )}
            <p className="mt-1 text-[11px] text-mutedink">
              Ditambahkan oleh {place.created_by} • Estimasi jarak dari{" "}
              {hasLiveGps ? "lokasi GPS kamu" : "pusat Kota Banjarmasin"}
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-skyaccent px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
            >
              <Navigation className="h-4 w-4" />
              Buka Rute Google Maps
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMemory(place);
              }}
              className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-visited transition hover:bg-emerald-100"
            >
              <Heart className="h-4 w-4" />
              Tulis Jurnal Kenangan
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-mutedink">Status Kunjungan</label>
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-stoneborder bg-ivory p-1.5">
              <button
                type="button"
                onClick={() => setStatus("wishlist")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                  status === "wishlist"
                    ? "bg-wishlist text-white shadow-sm"
                    : "text-mutedink hover:text-ink"
                }`}
              >
                <Clock className="h-3.5 w-3.5" /> Wishlist
              </button>
              <button
                type="button"
                onClick={() => setStatus("visited")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                  status === "visited"
                    ? "bg-visited text-white shadow-sm"
                    : "text-mutedink hover:text-ink"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Sudah Terlaksana
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-mutedink">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PlaceCategory)}
                className="w-full rounded-2xl border border-stoneborder bg-ivory px-3.5 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
              >
                {PLACE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-mutedink">Kabupaten / Kota</label>
              <select
                value={regency}
                onChange={(e) => setRegency(e.target.value as KalselRegency)}
                className="w-full rounded-2xl border border-stoneborder bg-ivory px-3.5 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
              >
                {KALSEL_REGENCIES.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-mutedink">Catatan Ajakan</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tulis rencana seru bareng Ebyy di tempat ini..."
              className="w-full rounded-2xl border border-stoneborder bg-ivory px-3.5 py-2.5 text-sm text-ink outline-none focus:border-skyaccent"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <div className="flex items-center justify-between gap-3 border-t border-stoneborder pt-4">
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleting ? "Menghapus..." : "Hapus"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveChanges}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-ink px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
