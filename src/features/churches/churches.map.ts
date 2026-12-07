import type { ChurchMapMarker, ChurchMapPoint } from "./churches.types";

/** Rounds a position to three decimals (about 100 m). Coarser rounding makes a short drag snap back. */
export function approximateCoordinates({ latitude, longitude }: ChurchMapPoint): ChurchMapPoint {
  return { latitude: Math.round(latitude * 1000) / 1000, longitude: Math.round(longitude * 1000) / 1000 };
}

/** Produces the marker's visible tooltip and screen-reader label. */
export function createChurchMarkerLabel(marker: ChurchMapMarker): string {
  return `${marker.name}, ${marker.address}`;
}

/** Returns southwest and northeast coordinates covering every marker or the search center. */
export function getChurchMapBounds(
  markers: readonly ChurchMapMarker[],
  center: { latitude: number; longitude: number },
  extraPoint?: { latitude: number; longitude: number } | null,
): [[number, number], [number, number]] {
  if (extraPoint) {
    const points = [...markers, extraPoint];
    const latitudes = points.map((point) => point.latitude);
    const longitudes = points.map((point) => point.longitude);
    return [
      [Math.min(...latitudes), Math.min(...longitudes)],
      [Math.max(...latitudes), Math.max(...longitudes)],
    ];
  }
  if (markers.length === 0) {
    return [
      [center.latitude, center.longitude],
      [center.latitude, center.longitude],
    ];
  }
  const latitudes = markers.map((marker) => marker.latitude);
  const longitudes = markers.map((marker) => marker.longitude);
  return [
    [Math.min(...latitudes), Math.min(...longitudes)],
    [Math.max(...latitudes), Math.max(...longitudes)],
  ];
}

/** Escapes API-owned marker copy before placing it in Leaflet's HTML marker icon. */
export function escapeChurchMapHtml(value: string): string {
  return value.replace(
    /[&<>'"]/gu,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!,
  );
}
