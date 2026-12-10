export interface Coordinates {
  lat: number;
  lng: number;
}

// Titik default: Pusat Kota Banjarmasin (fallback bila GPS tidak aktif)
export const BANJARMASIN_CENTER: Coordinates = {
  lat: -3.3194,
  lng: 114.5908,
};

// Titik tengah peta Kalimantan Selatan
export const KALSEL_CENTER: Coordinates = {
  lat: -3.0926,
  lng: 115.2838,
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

// Menghitung jarak garis lurus (Haversine) dalam kilometer
export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const R = 6371;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

// Estimasi kasar waktu tempuh darat (faktor jalan 1.28x, rata-rata 42 km/jam)
export function estimateTravelTime(km: number): string {
  const roadKm = km * 1.28;
  const minutes = Math.max(3, Math.round((roadKm / 42) * 60));
  if (minutes < 60) {
    return `~${minutes} mnt`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return remMinutes > 0 ? `~${hours} jam ${remMinutes} mnt` : `~${hours} jam`;
}

export function buildGoogleMapsDirectionUrl(lat: number, lng: number, name?: string): string {
  const params = new URLSearchParams({
    api: "1",
    destination: `${lat},${lng}`,
  });
  if (name) {
    params.set("query", name);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
