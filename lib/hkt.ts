// Hong Kong time helpers. HKT is UTC+8 all year (no daylight saving), so a
// fixed offset is exact. Form inputs and the model use local "YYYY-MM-DDTHH:mm".

export const HKT_OFFSET = "+08:00";
const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function isHktLocal(value: unknown): value is string {
  if (typeof value !== "string" || !LOCAL_RE.test(value)) return false;
  return !Number.isNaN(new Date(`${value}:00${HKT_OFFSET}`).getTime());
}

/** "2026-11-28T19:00" (HKT) -> Date */
export function hktLocalToDate(local: string): Date {
  return new Date(`${local}:00${HKT_OFFSET}`);
}

/** Date -> "2026-11-28T19:00" in HKT */
export function dateToHktLocal(date: Date): string {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

/** e.g. "Saturday 2026-11-28 14:05" for the model prompt */
export function describeNowHkt(now: Date = new Date()): string {
  const weekday = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    timeZone: "Asia/Hong_Kong",
  }).format(now);
  return `${weekday} ${dateToHktLocal(now).replace("T", " ")}`;
}
