"use client";

import { useEffect, useState } from "react";
import { hkDayKey, type Plan } from "@/lib/plans";

// Hong Kong Observatory open data (free, no key, CORS enabled).
// Today: current reading at Sha Tin (closest station to CUHK).
// Next 9 days: the 9-day forecast (min/max, chance of rain).
const BASE = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php?lang=en&dataType=";

export type PlanWeather = {
  emoji: string;
  label: string;
  temp: string; // "26°C" or "20–24°C"
  rain: string | null; // "Low", "Medium High"... (forecast days only)
  rainy: boolean;
  today: boolean;
};

type Forecast = {
  forecastDate: string; // YYYYMMDD
  ForecastIcon: number;
  forecastMintemp: { value: number };
  forecastMaxtemp: { value: number };
  PSR: string;
};
type Now = { icon: number[]; temperature: { data: { place: string; value: number }[] } };

// HKO weather icon codes -> emoji + short label.
const ICONS: Record<number, [string, string]> = {
  50: ["☀️", "Sunny"], 51: ["🌤️", "Sunny periods"], 52: ["⛅", "Sunny intervals"],
  53: ["🌦️", "Sunny, a few showers"], 54: ["🌦️", "Sunny intervals, showers"],
  60: ["☁️", "Cloudy"], 61: ["☁️", "Overcast"], 62: ["🌧️", "Light rain"], 63: ["🌧️", "Rain"],
  64: ["🌧️", "Heavy rain"], 65: ["⛈️", "Thunderstorms"],
  70: ["🌙", "Fine"], 71: ["🌙", "Fine"], 72: ["🌙", "Fine"], 73: ["🌙", "Fine"], 74: ["🌙", "Fine"], 75: ["🌙", "Fine"],
  76: ["☁️", "Mainly cloudy"], 77: ["🌙", "Mainly fine"],
  80: ["💨", "Windy"], 81: ["🌵", "Dry"], 82: ["💧", "Humid"], 83: ["🌫️", "Fog"], 84: ["🌫️", "Mist"], 85: ["🌫️", "Haze"],
  90: ["🥵", "Hot"], 91: ["🌡️", "Warm"], 92: ["🍃", "Cool"], 93: ["🥶", "Cold"],
};
const iconFor = (code: number): [string, string] => ICONS[code] ?? ["🌡️", "Weather"];

let cache: { at: number; data: Promise<{ fnd: Forecast[]; now: Now | null }> } | null = null;

function load() {
  if (cache && Date.now() - cache.at < 30 * 60_000) return cache.data;
  const data = Promise.all([
    fetch(`${BASE}fnd`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`${BASE}rhrread`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]).then(([f, n]) => ({ fnd: ((f?.weatherForecast ?? []) as Forecast[]), now: (n as Now) ?? null }));
  cache = { at: Date.now(), data };
  return data;
}

function forPlan(plan: Plan, fnd: Forecast[], now: Now | null, nowMs: number): PlanWeather | null {
  const day = hkDayKey(plan.starts_at).replace(/-/g, "");
  if (day === hkDayKey(nowMs).replace(/-/g, "")) {
    if (!now) return null;
    const [emoji, label] = iconFor(now.icon?.[0]);
    const st = now.temperature?.data?.find((t) => t.place === "Sha Tin") ?? now.temperature?.data?.[0];
    return { emoji, label, temp: st ? `${st.value}°C` : "", rain: null, rainy: [62, 63, 64, 65].includes(now.icon?.[0]), today: true };
  }
  const f = fnd.find((x) => x.forecastDate === day);
  if (!f) return null;
  const [emoji, label] = iconFor(f.ForecastIcon);
  return {
    emoji,
    label,
    temp: `${f.forecastMintemp.value}–${f.forecastMaxtemp.value}°C`,
    rain: f.PSR,
    rainy: /high/i.test(f.PSR) || [62, 63, 64, 65].includes(f.ForecastIcon),
    today: false,
  };
}

// Weather for the plan's day (null while loading, offline, or beyond 9 days).
export function useWeather(plan: Plan, nowMs: number, enabled = true) {
  const [w, setW] = useState<PlanWeather | null>(null);
  const key = `${plan.id}-${hkDayKey(plan.starts_at)}`;
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    load().then(({ fnd, now }) => alive && setW(forPlan(plan, fnd, now, Date.now())));
    return () => {
      alive = false;
    };
    // Recompute when the plan's day changes; nowMs only matters across midnight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, hkDayKey(nowMs)]);
  return w;
}
