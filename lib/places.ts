// Approximate map positions for places people write in `plans.area`.
// The schema has no coordinates, so the map matches the area (and venue note)
// against this list. Plans that match nothing are listed under the map instead.
// Positions are approximate (building or district level), and the UI says so.

export type Place = { name: string; lat: number; lng: number };

// First match wins, so put specific places before broad ones.
const PLACES: { keys: string[]; place: Place }[] = [
  { keys: ["sports centre", "sports center", "sport centre"], place: { name: "CUHK Sports Centre", lat: 22.4176, lng: 114.2096 } },
  { keys: ["university library", "main library"], place: { name: "CUHK University Library", lat: 22.4196, lng: 114.2054 } },
  { keys: ["chung chi"], place: { name: "Chung Chi College", lat: 22.4158, lng: 114.2084 } },
  { keys: ["new asia"], place: { name: "New Asia College", lat: 22.4210, lng: 114.2075 } },
  { keys: ["united college"], place: { name: "United College", lat: 22.4216, lng: 114.2049 } },
  { keys: ["shaw college"], place: { name: "Shaw College", lat: 22.4226, lng: 114.2005 } },
  { keys: ["morningside", "s.h. ho", "sh ho", "wu yee sun", "lee woo sing"], place: { name: "CUHK upper campus colleges", lat: 22.4213, lng: 114.2016 } },
  { keys: ["university station", "university mtr"], place: { name: "University MTR station", lat: 22.4140, lng: 114.2101 } },
  { keys: ["science park"], place: { name: "Science Park", lat: 22.4252, lng: 114.2101 } },
  { keys: ["cuhk", "campus", "chinese university"], place: { name: "CUHK campus", lat: 22.4196, lng: 114.2068 } },
  { keys: ["ma on shan"], place: { name: "Ma On Shan", lat: 22.4249, lng: 114.2316 } },
  { keys: ["fo tan"], place: { name: "Fo Tan", lat: 22.3953, lng: 114.1980 } },
  { keys: ["tai wai"], place: { name: "Tai Wai", lat: 22.3727, lng: 114.1786 } },
  { keys: ["sha tin", "shatin", "new town plaza"], place: { name: "Sha Tin", lat: 22.3823, lng: 114.1885 } },
  { keys: ["tai po"], place: { name: "Tai Po", lat: 22.4445, lng: 114.1650 } },
  { keys: ["mong kok", "mongkok"], place: { name: "Mong Kok", lat: 22.3193, lng: 114.1694 } },
  { keys: ["tsim sha tsui", "tst"], place: { name: "Tsim Sha Tsui", lat: 22.2976, lng: 114.1722 } },
  { keys: ["causeway bay"], place: { name: "Causeway Bay", lat: 22.2802, lng: 114.1849 } },
  { keys: ["quarry bay"], place: { name: "Quarry Bay", lat: 22.2877, lng: 114.2096 } },
  { keys: ["central"], place: { name: "Central", lat: 22.2819, lng: 114.1580 } },
];

export const CAMPUS_CENTER: [number, number] = [22.4196, 114.2068];

export function findPlace(area: string, venueNote?: string | null): Place | null {
  const text = ` ${area} ${venueNote ?? ""} `.toLowerCase();
  // The area is what the host chose; try it alone first, then with the note.
  for (const source of [` ${area.toLowerCase()} `, text]) {
    const hit = PLACES.find((p) => p.keys.some((k) => source.includes(k)));
    if (hit) return hit.place;
  }
  return null;
}

// Several plans at the same place would hide each other; spread them a little
// (about 25 m) in a stable direction per plan.
export function spread(place: Place, id: string): [number, number] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const angle = ((h >>> 0) % 360) * (Math.PI / 180);
  const r = 0.00022;
  return [place.lat + r * Math.sin(angle), place.lng + r * Math.cos(angle)];
}
