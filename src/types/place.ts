import type { KalselRegency, PlaceCategory, PlaceStatus } from "@/lib/kalsel";

export interface PlaceRecord {
  id: string;
  google_place_id: string | null;
  name: string;
  regency: KalselRegency;
  category: PlaceCategory;
  status: PlaceStatus;
  address: string | null;
  lat: number;
  lng: number;
  auto_photos: string[];
  wishlist_note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface PlaceSearchCandidate {
  googlePlaceId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  suggestedRegency: KalselRegency;
  thumbnailUrl?: string;
}

export interface MemoryRecord {
  id: string;
  place_id: string;
  visited_at: string;
  rating_wili: number | null;
  rating_ebyy: number | null;
  journal_note: string | null;
  couple_photos: string[];
  created_at: string;
}
