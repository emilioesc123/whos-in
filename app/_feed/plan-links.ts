"use client";

import { hkClock, hkDayLabel, peopleIn, splitTitle, type Plan } from "@/lib/plans";

// ---- Share ----

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

export function planUrl(planId: string) {
  return `${window.location.origin}/plans/${planId}`;
}

// Opens the phone's share sheet (WhatsApp, Instagram, ...). Where that is not
// available (most desktop browsers) the link is copied instead.
export async function sharePlan(plan: Plan, now: number): Promise<ShareResult> {
  const { title } = splitTitle(plan.activity);
  const left = Math.max(0, plan.capacity - peopleIn(plan, "joined").length);
  const url = planUrl(plan.id);
  const text =
    `${title} · ${hkDayLabel(plan.starts_at, now)} ${hkClock(plan.starts_at)} at ${plan.area}. ` +
    (left > 0 ? `${left} place${left === 1 ? "" : "s"} left. Who's in?` : "It's full, join the waiting list!");

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title: `${title} | Who's In?`, text, url });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "cancelled";
      // Fall through to copying.
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}

export function shareMessage(r: ShareResult) {
  if (r === "copied") return { text: "Link copied. Paste it in your group chat!", tone: "good" as const };
  if (r === "failed") return { text: "Could not share. Copy the address from the browser instead.", tone: "bad" as const };
  return null;
}

// ---- Add to calendar (.ics) ----

// UTC timestamp in iCalendar form: 20261202T081500Z
const icsTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Escape text values (RFC 5545).
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

// RFC 5545: lines longer than 75 characters continue on the next line after a space.
function fold(line: string) {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(" " + line.slice(i, i + 74));
  return parts.join("\r\n");
}

// The schema has no end time, so the event lasts 2 hours by default.
export const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

export function planToIcs(plan: Plan, url: string, stamp: string) {
  const { title } = splitTitle(plan.activity);
  const end = new Date(Date.parse(plan.starts_at) + DEFAULT_DURATION_MS).toISOString();
  const where = plan.venue_note ? `${plan.area} - ${plan.venue_note}` : plan.area;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Who's In//SEEM3680 Group 02//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${plan.id}@whos-in`,
    `DTSTAMP:${icsTime(stamp)}`,
    `DTSTART:${icsTime(plan.starts_at)}`,
    `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(`${title} (Who's In?)`)}`,
    `LOCATION:${icsText(where)}`,
    `DESCRIPTION:${icsText(
      `Plan on Who's In?\nJoin deadline: ${hkClock(plan.deadline)} HKT\n` +
        `End time is an estimate (2 h).\nGroup chat and details: ${url}`,
    )}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(`${title} starts in 30 minutes`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

// Downloads the .ics; phones open it straight in Calendar.
export function addToCalendar(plan: Plan) {
  const ics = planToIcs(plan, planUrl(plan.id), new Date().toISOString());
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const slug = splitTitle(plan.activity).title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan";
  a.download = `${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
