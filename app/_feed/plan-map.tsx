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
};

// OpenStreetMap tiles: no API key. Attribution is required and shown on the map.
// Fine for a class demo; heavy production use would need a tile provider.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function PlanMap({ points, center, zoom = 15, selectedId, onSelect, interactive = true, className }: Props) {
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
    return () => {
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
      map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), {
        padding: [48, 48],
        maxZoom: 16,
      });
      fitted.current = true;
    }
  }, [points, selectedId, interactive]);

  useEffect(() => {
    const p = points.find((x) => x.id === selectedId);
    if (p && mapRef.current) {
      const m = mapRef.current;
      m.flyTo([p.lat, p.lng], Math.max(m.getZoom(), 15), { duration: 0.5 });
    }
  }, [selectedId, points]);

  return <div ref={el} className={className} />;
}
