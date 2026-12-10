export const KALSEL_REGENCIES = [
  "Kota Banjarmasin",
  "Kota Banjarbaru",
  "Kabupaten Banjar",
  "Kabupaten Barito Kuala",
  "Kabupaten Tapin",
  "Kabupaten Hulu Sungai Selatan",
  "Kabupaten Hulu Sungai Tengah",
  "Kabupaten Hulu Sungai Utara",
  "Kabupaten Balangan",
  "Kabupaten Tabalong",
  "Kabupaten Tanah Laut",
  "Kabupaten Tanah Bumbu",
  "Kabupaten Kotabaru",
] as const;

export type KalselRegency = (typeof KALSEL_REGENCIES)[number];

export const PLACE_CATEGORIES = [
  "Cafe",
  "Alam",
  "Kuliner",
  "Wisata Air",
  "Hidden Gem",
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export type PlaceStatus = "wishlist" | "visited";

export const KALSEL_BOUNDS = {
  low: { latitude: -4.25, longitude: 114.30 },
  high: { latitude: -1.30, longitude: 116.55 },
};

export function isWithinKalsel(lat: number, lng: number): boolean {
  return (
    lat >= KALSEL_BOUNDS.low.latitude &&
    lat <= KALSEL_BOUNDS.high.latitude &&
    lng >= KALSEL_BOUNDS.low.longitude &&
    lng <= KALSEL_BOUNDS.high.longitude
  );
}

const REGENCY_KEYWORDS: Array<{ regency: KalselRegency; keywords: string[] }> = [
  { regency: "Kota Banjarmasin", keywords: ["banjarmasin"] },
  { regency: "Kota Banjarbaru", keywords: ["banjarbaru", "landasan ulin", "cempaka", "liang anggang"] },
  { regency: "Kabupaten Banjar", keywords: ["martapura", "karang intan", "gambut", "kertak hanyar", "kabupaten banjar", "kab. banjar", "sungai tabuk", "astambul", "pengaron", "paramasan"] },
  { regency: "Kabupaten Barito Kuala", keywords: ["marabahan", "barito kuala", "batola", "alalak", "handil bakti", "tamban"] },
  { regency: "Kabupaten Tapin", keywords: ["rantau", "tapin", "binuang", "lokpaikat"] },
  { regency: "Kabupaten Hulu Sungai Selatan", keywords: ["kandangan", "loksado", "hulu sungai selatan", "daha"] },
  { regency: "Kabupaten Hulu Sungai Tengah", keywords: ["barabai", "hulu sungai tengah", "hantakan", "batu benawa"] },
  { regency: "Kabupaten Hulu Sungai Utara", keywords: ["amuntai", "hulu sungai utara", "danau panggang"] },
  { regency: "Kabupaten Balangan", keywords: ["paringin", "balangan", "juai", "awayan", "halong"] },
  { regency: "Kabupaten Tabalong", keywords: ["tanjung", "tabalong", "murung pudak", "kelua"] },
  { regency: "Kabupaten Tanah Laut", keywords: ["pelaihari", "tanah laut", "takisung", "bati-bati", "jorong", "panyipatan", "batakan"] },
  { regency: "Kabupaten Tanah Bumbu", keywords: ["batulicin", "tanah bumbu", "pagatan", "simpang empat", "satui", "angsan"] },
  { regency: "Kabupaten Kotabaru", keywords: ["kotabaru", "pulau laut", "stagen", "siring laut"] },
];

export function detectKalselRegency(address: string): KalselRegency {
  const normalized = address.toLowerCase();
  for (const entry of REGENCY_KEYWORDS) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry.regency;
    }
  }
  return "Kota Banjarmasin";
}
