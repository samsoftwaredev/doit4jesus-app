"use dom";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";

import {
  approximateCoordinates,
  createChurchMarkerLabel,
  escapeChurchMapHtml,
  getChurchMapBounds,
} from "../../churches.map";
import type { ChurchMapMarker, ChurchMapProps } from "../../churches.types";

/** Radius of the soft circle that shows the pin is only approximate. */
const APPROXIMATE_RADIUS_METERS = 400;

type MapRuntime = { L: typeof import("leaflet"); map: LeafletMap };

/** Renders the interactive Leaflet directory map on web and inside Expo's native DOM bridge. */
export default function ChurchMap({
  center,
  markers,
  onMoveUserLocation,
  onSelectChurch,
  selectedChurchId,
  selectedChurchIds,
  userLocation,
  userLocationLabel = "Your approximate location",
}: ChurchMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const churchLayerRef = useRef<LayerGroup | null>(null);
  const onSelectChurchRef = useRef(onSelectChurch);
  const onMoveUserLocationRef = useRef(onMoveUserLocation);
  const [runtime, setRuntime] = useState<MapRuntime | null>(null);
  const centerLatitude = center.latitude;
  const centerLongitude = center.longitude;
  const userLatitude = userLocation?.latitude ?? null;
  const userLongitude = userLocation?.longitude ?? null;
  const canMovePin = onMoveUserLocation !== undefined;
  const selectedKey = selectedChurchIds ? selectedChurchIds.join(",") : (selectedChurchId ?? "");
  // Compared by value: every parent render sends new arrays, which must not redraw or re-zoom the map.
  const markersKey = JSON.stringify(markers);
  const stableMarkers = useMemo(() => JSON.parse(markersKey) as ChurchMapMarker[], [markersKey]);

  useEffect(
    /** Keeps the latest callbacks available to Leaflet listeners without redrawing. */
    function synchronizeCallbacks() {
      onSelectChurchRef.current = onSelectChurch;
      onMoveUserLocationRef.current = onMoveUserLocation;
    },
    [onMoveUserLocation, onSelectChurch],
  );

  useEffect(
    /** Creates the map once, loading Leaflet only in the DOM runtime. */
    function createMap() {
      let active = true;
      let map: LeafletMap | null = null;

      async function initializeMap(): Promise<void> {
        const leafletModule = await import("leaflet");
        if (!active || !containerRef.current) return;
        const L = leafletModule.default;
        map = L.map(containerRef.current, { scrollWheelZoom: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        }).addTo(map);
        churchLayerRef.current = L.layerGroup().addTo(map);
        setRuntime({ L, map });
      }

      void initializeMap();
      return () => {
        active = false;
        map?.remove();
        churchLayerRef.current = null;
        setRuntime(null);
      };
    },
    [],
  );

  useEffect(
    /** Fits the view when the searched area, results or pin position change. */
    function synchronizeView() {
      if (!runtime) return;
      const { map } = runtime;
      const searchCenter = { latitude: centerLatitude, longitude: centerLongitude };
      const userPoint =
        userLatitude !== null && userLongitude !== null ? { latitude: userLatitude, longitude: userLongitude } : null;
      if (userPoint && stableMarkers.length > 0) {
        map.fitBounds(getChurchMapBounds(stableMarkers, searchCenter, userPoint), { maxZoom: 15, padding: [28, 28] });
      } else if (userPoint) {
        map.setView([userPoint.latitude, userPoint.longitude], 13);
      } else if (stableMarkers.length === 0) {
        map.setView([centerLatitude, centerLongitude], 12);
      } else if (stableMarkers.length === 1) {
        map.setView([stableMarkers[0]!.latitude, stableMarkers[0]!.longitude], 14);
      } else {
        map.fitBounds(getChurchMapBounds(stableMarkers, searchCenter), { padding: [28, 28] });
      }
    },
    [centerLatitude, centerLongitude, runtime, stableMarkers, userLatitude, userLongitude],
  );

  useEffect(
    /** Redraws the accessible church markers when results or selection change. */
    function synchronizeChurchMarkers() {
      const layer = churchLayerRef.current;
      if (!runtime || !layer) return;
      const { L } = runtime;
      const selectedIds = selectedKey.split(",");
      layer.clearLayers();
      for (const marker of stableMarkers) {
        const selected = selectedIds.includes(marker.id);
        const label = createChurchMarkerLabel(marker);
        const icon = L.divIcon({
          className: "church-map-marker-shell",
          html: `<span aria-hidden="true" class="church-map-marker${selected ? " selected" : ""}"><svg class="church-map-marker-building" viewBox="0 0 24 24"><path fill="currentColor" d="M11 2h2v3h3v2h-3v2.2l7 4.1V22h-6v-5h-4v5H4v-8.7l7-4.1V7H8V5h3V2Z"/></svg></span>`,
          iconAnchor: [18, 18],
          iconSize: [36, 36],
        });
        L.marker([marker.latitude, marker.longitude], { alt: label, icon, keyboard: true, title: label })
          .addTo(layer)
          .bindTooltip(escapeChurchMapHtml(marker.name))
          .on("click", () => void onSelectChurchRef.current(marker.id));
      }
    },
    [runtime, selectedKey, stableMarkers],
  );

  useEffect(
    /** Draws the approximate user pin, draggable when a move handler is supplied. */
    function synchronizeUserPin() {
      if (!runtime || userLatitude === null || userLongitude === null) return;
      const { L, map } = runtime;
      const circle = L.circle([userLatitude, userLongitude], {
        color: "#3B82F6",
        fillOpacity: 0.15,
        interactive: false,
        radius: APPROXIMATE_RADIUS_METERS,
        weight: 1,
      }).addTo(map);
      const pin = L.marker([userLatitude, userLongitude], {
        alt: userLocationLabel,
        autoPan: canMovePin,
        draggable: canMovePin,
        icon: L.divIcon({
          className: "church-map-marker-shell",
          html: '<svg aria-hidden="true" class="church-map-user-pin" viewBox="0 0 24 24"><path fill="#3B82F6" stroke="#ffffff" stroke-width="1.5" d="M12 1a8 8 0 0 0-8 8c0 6 8 14 8 14s8-8 8-14a8 8 0 0 0-8-8Z"/><circle cx="12" cy="9" r="3" fill="#ffffff"/></svg>',
          iconAnchor: [22, 42],
          iconSize: [44, 44],
        }),
        keyboard: false,
        title: userLocationLabel,
        zIndexOffset: 1000,
      })
        .addTo(map)
        .bindTooltip(escapeChurchMapHtml(userLocationLabel), { direction: "top", offset: [0, -38] });
      pin.on("drag", () => circle.setLatLng(pin.getLatLng()));
      pin.on("dragend", () => {
        const { lat, lng } = pin.getLatLng().wrap();
        const position = approximateCoordinates({ latitude: lat, longitude: lng });
        pin.setLatLng([position.latitude, position.longitude]);
        circle.setLatLng([position.latitude, position.longitude]);
        void onMoveUserLocationRef.current?.(position);
      });
      return () => {
        pin.remove();
        circle.remove();
      };
    },
    [canMovePin, runtime, userLatitude, userLocationLabel, userLongitude],
  );

  return (
    <div style={{ height: "100%", minHeight: 320, position: "relative", width: "100%" }}>
      <style>{`
        .leaflet-container { background: #102D45; font-family: system-ui, sans-serif; height: 100%; width: 100%; }
        .church-map-marker-shell { background: transparent; border: 0; }
        .church-map-marker { align-items: center; background: #163A57; border: 2px solid #F1C46A; border-radius: 999px; color: #F1C46A; display: flex; font-size: 20px; height: 32px; justify-content: center; width: 32px; }
        .church-map-marker-building { height: 20px; width: 20px; }
        .church-map-user-pin { display: block; filter: drop-shadow(0 2px 3px rgba(0,0,0,0.45)); height: 44px; width: 44px; }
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
