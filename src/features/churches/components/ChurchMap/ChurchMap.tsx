"use dom";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";

import { createChurchMarkerLabel, escapeChurchMapHtml, getChurchMapBounds } from "../../churches.map";
import type { ChurchMapProps } from "../../churches.types";

/** Renders the interactive Leaflet directory map on web and inside Expo's native DOM bridge. */
export default function ChurchMap({
  center,
  markers,
  onSelectChurch,
  selectedChurchId,
  selectedChurchIds,
  userLocation,
  userLocationLabel = "You are here",
}: ChurchMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const centerLatitude = center.latitude;
  const centerLongitude = center.longitude;
  const userLatitude = userLocation?.latitude ?? null;
  const userLongitude = userLocation?.longitude ?? null;
  const selectedKey = selectedChurchIds ? selectedChurchIds.join(",") : null;

  useEffect(
    /** Recreates the lightweight map when search results or selection change. */
    function synchronizeMap() {
      let active = true;

      /** Loads Leaflet only in the DOM runtime and binds accessible result markers. */
      async function initializeMap(): Promise<void> {
        const leafletModule = await import("leaflet");
        if (!active || !containerRef.current) return;
        const L = leafletModule.default;
        mapRef.current?.remove();
        const map = L.map(containerRef.current, { scrollWheelZoom: false });
        mapRef.current = map;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        }).addTo(map);

        for (const marker of markers) {
          const selected =
            selectedKey !== null ? selectedKey.split(",").includes(marker.id) : marker.id === selectedChurchId;
          const label = createChurchMarkerLabel(marker);
          const icon = L.divIcon({
            className: "church-map-marker-shell",
            html: `<span aria-hidden="true" class="church-map-marker${selected ? " selected" : ""}"><svg class="church-map-marker-building" viewBox="0 0 24 24"><path fill="currentColor" d="M11 2h2v3h3v2h-3v2.2l7 4.1V22h-6v-5h-4v5H4v-8.7l7-4.1V7H8V5h3V2Z"/></svg></span>`,
            iconAnchor: [18, 18],
            iconSize: [36, 36],
          });
          L.marker([marker.latitude, marker.longitude], {
            alt: label,
            icon,
            keyboard: true,
            title: label,
          })
            .addTo(map)
            .bindTooltip(escapeChurchMapHtml(marker.name))
            .on("click", () => void onSelectChurch(marker.id));
        }

        const userPoint =
          userLatitude !== null && userLongitude !== null ? { latitude: userLatitude, longitude: userLongitude } : null;
        if (userPoint) {
          L.marker([userPoint.latitude, userPoint.longitude], {
            alt: userLocationLabel,
            icon: L.divIcon({
              className: "church-map-marker-shell",
              html: '<span aria-hidden="true" class="church-map-user"></span>',
              iconAnchor: [9, 9],
              iconSize: [18, 18],
            }),
            keyboard: false,
            title: userLocationLabel,
            zIndexOffset: 1000,
          })
            .addTo(map)
            .bindTooltip(escapeChurchMapHtml(userLocationLabel));
        }

        if (userPoint && markers.length > 0) {
          map.fitBounds(
            getChurchMapBounds(markers, { latitude: centerLatitude, longitude: centerLongitude }, userPoint),
            {
              maxZoom: 15,
              padding: [28, 28],
            },
          );
        } else if (userPoint) {
          map.setView([userPoint.latitude, userPoint.longitude], 13);
        } else if (markers.length === 0) {
          map.setView([centerLatitude, centerLongitude], 12);
        } else if (markers.length === 1) {
          map.setView([markers[0]!.latitude, markers[0]!.longitude], 14);
        } else {
          map.fitBounds(getChurchMapBounds(markers, { latitude: centerLatitude, longitude: centerLongitude }), {
            padding: [28, 28],
          });
        }
      }

      void initializeMap();
      return () => {
        active = false;
        mapRef.current?.remove();
        mapRef.current = null;
      };
    },
    [
      centerLatitude,
      centerLongitude,
      markers,
      onSelectChurch,
      selectedChurchId,
      selectedKey,
      userLatitude,
      userLocationLabel,
      userLongitude,
    ],
  );

  return (
    <div style={{ height: "100%", minHeight: 320, position: "relative", width: "100%" }}>
      <style>{`
        .leaflet-container { background: #102D45; font-family: system-ui, sans-serif; height: 100%; width: 100%; }
        .church-map-marker-shell { background: transparent; border: 0; }
        .church-map-marker { align-items: center; background: #163A57; border: 2px solid #F1C46A; border-radius: 999px; color: #F1C46A; display: flex; font-size: 20px; height: 32px; justify-content: center; width: 32px; }
        .church-map-marker-building { height: 20px; width: 20px; }
        .church-map-user { background: #3B82F6; border: 3px solid #ffffff; border-radius: 999px; box-shadow: 0 0 0 6px rgba(59,130,246,0.3); display: block; height: 18px; width: 18px; }
        .church-map-marker.selected { background: #245E48; border-color: #ffffff; color: #ffffff; transform: scale(1.12); }
        .leaflet-control-attribution { font-size: 10px; }
      `}</style>
      <div
        aria-label="Church results map"
        ref={containerRef}
        role="application"
        style={{ height: "100%", width: "100%" }}
      />
    </div>
  );
}
