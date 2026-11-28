// Plain module (not "use client") so the server page can read it too.
export type Tab = "discover" | "map" | "plans" | "me";
export const TABS: Tab[] = ["discover", "map", "plans", "me"];
