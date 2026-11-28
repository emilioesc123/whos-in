"use client";

// Leaflet touches `window`, so load this file only in the browser:
// dynamic(() => import("./plan-map"), { ssr: false }).
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label: string; // short text inside the pin, e.g. "3/5"
  title: string; // tooltip / accessible name
  muted?: boolean;
};

type Props = {
  points: MapPoint[];
  center: [number, number];
  zoom?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  interactive?: boolean;
  className?: string;
  // Change this number to fit all pins again (the "recenter" button).
  recenter?: number;
  // Extra space kept free at the bottom (e.g. a card carousel over the map).
  bottomPad?: number;
};

// OpenStreetMap tiles: no API key. Attribution is required and shown on the map.
// Fine for a class demo; heavy production use would need a tile provider.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function PlanMap({
  points,
  center,
  zoom = 15,
  selectedId,
  onSelect,
  interactive = true,
  className,
  recenter = 0,
  bottomPad = 0,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  // Create the map once. Later prop changes only move markers.
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, {
      zoomControl: false,
      dragging: interactive,
      touchZoom: interactive,
      scrollWheelZoom: false, // keep page scrolling; zoom with pinch or +/-
      doubleClickZoom: interactive,
      boxZoom: false,
      keyboard: interactive,
      tapHold: false,
    }).setView(center, zoom);
    if (interactive) L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Keep tiles filling the box when the layout changes size.
    const ro = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      fitted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is created once
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    for (const p of points) {
      const on = p.id === selectedId;
      const icon = L.divIcon({
        className: "pin-wrap",
        html: `<div class="pin${on ? " on" : ""}${p.muted ? " muted" : ""}" style="--cat:${p.color}"><span>${escape(p.label)}</span></div>`,
        iconSize: [44, 52],
        iconAnchor: [22, 50],
      });
      const marker = L.marker([p.lat, p.lng], {
        icon,
        title: p.title,
        alt: p.title,
        keyboard: interactive,
        interactive,
        zIndexOffset: on ? 1000 : 0,
      });
      marker.on("click", () => onSelectRef.current?.(p.id));
      layer.addLayer(marker);
    }
    // Fit all pins the first time there are some (only on the full map).
    if (!fitted.current && interactive && points.length > 1) {
      map.invalidateSize({ pan: false });
      fitAll(map, points, bottomPad, false);
      fitted.current = true;
    }
  }, [points, selectedId, interactive, bottomPad]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenter === 0 || points.length === 0) return;
    fitAll(map, points, bottomPad, true);
    // Only when the button is pressed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter]);

  // Fly to a pin only when the selection changes after the first render
  // (the first view fits all pins instead).
  const lastSelected = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const prev = lastSelected.current;
    lastSelected.current = selectedId;
    if (prev === undefined || prev === selectedId) return;
    const p = points.find((x) => x.id === selectedId);
    if (p && mapRef.current) {
      const m = mapRef.current;
      const z = Math.max(m.getZoom(), 15);
      // Aim a bit lower so the pin is not hidden behind the bottom cards.
      const target = m.unproject(m.project([p.lat, p.lng], z).add([0, bottomPad / 2]), z);
      m.flyTo(target, z, { duration: 0.5 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fly only when the selection changes
  }, [selectedId]);

  return <div ref={el} className={className} />;
}

function fitAll(map: L.Map, points: MapPoint[], bottomPad: number, animate: boolean) {
  if (points.length === 1) {
    map.setView([points[0].lat, points[0].lng], 16, { animate });
    return;
  }
  const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
  const opts = { paddingTopLeft: [40, 90] as L.PointTuple, paddingBottomRight: [40, 40 + bottomPad] as L.PointTuple, maxZoom: 16 };
  if (animate) map.flyToBounds(bounds, { ...opts, duration: 0.6 });
  else map.fitBounds(bounds, { ...opts, animate: false });
}
