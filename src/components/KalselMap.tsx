"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Compass, Layers, LocateFixed } from "lucide-react";
import {
  buildGoogleMapsDirectionUrl,
  calculateDistanceKm,
  estimateTravelTime,
  formatDistanceKm,
  KALSEL_CENTER,
  type Coordinates,
} from "@/lib/geo";
import type { PlaceRecord } from "@/types/place";

interface KalselMapProps {
  places: PlaceRecord[];
  origin: Coordinates;
  hasLiveGps: boolean;
  onRequestGps: () => void;
  onSelectPlace: (place: PlaceRecord) => void;
}

type MapStyle = "street" | "satellite";

function createPinIcon(status: "wishlist" | "visited") {
  const fill = status === "visited" ? "#10B981" : "#F59E0B";
  const ring = status === "visited" ? "rgba(16, 185, 129, 0.28)" : "rgba(245, 158, 11, 0.28)";

  return L.divIcon({
    className: "custom-kalsel-pin",
    html: `<div style="
      width: 32px;
      height: 32px;
      border-radius: 9999px;
      background: ${fill};
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px ${ring}, 0 6px 14px rgba(15,23,42,0.25);
      display: flex;
      align-items: center;
      justify-content: center;
    "><span style="width: 9px; height: 9px; border-radius: 9999px; background: #FFFFFF;"></span></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

function createUserIcon() {
  return L.divIcon({
    className: "custom-user-pin",
    html: `<div style="
      width: 20px;
      height: 20px;
      border-radius: 9999px;
      background: #0EA5E9;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 7px rgba(14, 165, 233, 0.30);
    "></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export function KalselMap({
  places,
  origin,
  hasLiveGps,
  onRequestGps,
  onSelectPlace,
}: KalselMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyle>("street");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [KALSEL_CENTER.lat, KALSEL_CENTER.lng],
      zoom: 8,
      zoomControl: true,
    });

    const streetLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = streetLayer;
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      mapStyle === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

    const attr =
      mapStyle === "satellite"
        ? "Tiles &copy; Esri"
        : "&copy; OpenStreetMap contributors";

    tileLayerRef.current = L.tileLayer(url, {
      attribution: attr,
      maxZoom: 19,
    }).addTo(map);
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (hasLiveGps) {
      L.marker([origin.lat, origin.lng], { icon: createUserIcon() })
        .bindTooltip("Posisi Kamu", { direction: "top" })
        .addTo(group);
    }

    const boundsPoints: L.LatLngExpression[] = [];

    places.forEach((place) => {
      boundsPoints.push([place.lat, place.lng]);
      const distKm = calculateDistanceKm(origin, { lat: place.lat, lng: place.lng });
      const mapsUrl = buildGoogleMapsDirectionUrl(place.lat, place.lng, place.name);
      const photoHtml = place.auto_photos[0]
        ? `<img src="${place.auto_photos[0]}" alt="${place.name.replace(/"/g, "&quot;")}" style="width:100%;height:118px;object-fit:cover;display:block;" />`
        : `<div style="width:100%;height:76px;background:#FFFDF7;display:flex;align-items:center;justify-content:center;font-size:11px;color:#64748B;">Foto belum tersedia</div>`;

      const statusBadge =
        place.status === "visited"
          ? `<span style="background:#10B981;color:#fff;font-size:10px;font-weight:700;padding:3px 9px;border-radius:999px;border:1.5px solid #fff;">Misi Selesai</span>`
          : `<span style="background:#F59E0B;color:#fff;font-size:10px;font-weight:700;padding:3px 9px;border-radius:999px;border:1.5px solid #fff;">Misi Aktif</span>`;

      const popupEl = document.createElement("div");
      popupEl.innerHTML = `
        <div style="background:#fff;">
          <div style="position:relative;">
            ${photoHtml}
            <div style="position:absolute;top:8px;left:8px;">${statusBadge}</div>
          </div>
          <div style="padding:12px;">
            <div style="font-size:10px;font-weight:800;color:#0EA5E9;text-transform:uppercase;letter-spacing:0.03em;">${place.category} • ${place.regency}</div>
            <div style="font-size:15px;font-weight:800;color:#1E293B;margin-top:2px;">${place.name}</div>
            <div style="font-size:11px;font-weight:600;color:#64748B;margin-top:4px;">Jarak ${formatDistanceKm(distKm)} (${estimateTravelTime(distKm)})</div>
            <div style="display:flex;gap:6px;margin-top:10px;">
              <button data-action="detail" style="flex:1;background:#1E293B;color:#fff;border:none;border-radius:12px;padding:8px;font-size:11px;font-weight:700;cursor:pointer;">Buka Misi</button>
              <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;background:#F0F9FF;color:#0284C7;border:1.5px solid #BAE6FD;border-radius:12px;padding:8px;font-size:11px;font-weight:700;text-decoration:none;">Rute Maps</a>
            </div>
          </div>
        </div>
      `;

      const detailBtn = popupEl.querySelector('[data-action="detail"]');
      if (detailBtn) {
        detailBtn.addEventListener("click", () => {
          onSelectPlace(place);
        });
      }

      L.marker([place.lat, place.lng], { icon: createPinIcon(place.status) })
        .bindPopup(popupEl)
        .addTo(group);
    });

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13, { animate: true });
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [44, 44], maxZoom: 14 });
    } else {
      map.setView([KALSEL_CENTER.lat, KALSEL_CENTER.lng], 8);
    }
  }, [places, origin, hasLiveGps, onSelectPlace]);

  const handleRecenterKalsel = () => {
    mapRef.current?.setView([KALSEL_CENTER.lat, KALSEL_CENTER.lng], 8, { animate: true });
  };

  return (
    <div className="game-card overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-stoneborder bg-ivory px-4 py-3">
        <div className="flex items-center gap-3.5 text-xs font-bold text-ink">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-white bg-wishlist shadow-sm" /> Misi Aktif
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-white bg-visited shadow-sm" /> Selesai
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === "street" ? "satellite" : "street"))}
            className="game-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-stoneborder bg-white px-3 py-1.5 text-xs font-bold text-ink shadow-game-btn-soft hover:border-skyaccent"
          >
            <Layers className="h-3.5 w-3.5 text-skyaccent" />
            {mapStyle === "street" ? "Satelit" : "Peta Jalan"}
          </button>
          <button
            type="button"
            onClick={onRequestGps}
            className="game-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-stoneborder bg-white px-3 py-1.5 text-xs font-bold text-ink shadow-game-btn-soft hover:border-skyaccent"
          >
            <LocateFixed className="h-3.5 w-3.5 text-skyaccent" />
            {hasLiveGps ? "GPS Aktif" : "GPS"}
          </button>
          <button
            type="button"
            onClick={handleRecenterKalsel}
            className="game-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-stoneborder bg-white px-3 py-1.5 text-xs font-bold text-mutedink shadow-game-btn-soft hover:text-ink"
          >
            <Compass className="h-3.5 w-3.5" />
            Kalsel
          </button>
        </div>
      </div>
      <div ref={containerRef} className="h-[58vh] min-h-[380px] max-h-[620px] w-full" />
    </div>
  );
}
