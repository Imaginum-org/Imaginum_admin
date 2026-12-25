import { useSyncExternalStore } from "react";

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* Dates: always shown in India time, wherever you open the panel ----------- */
const IST = "Asia/Kolkata";
const day = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" });
const nice = new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short", day: "numeric", month: "short" });
const clock = new Intl.DateTimeFormat("en-US", { timeZone: IST, hour: "numeric", minute: "2-digit" });
const hm = new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit" });

export const istDay = (d: Date | string) => day.format(new Date(d));
export const niceDay = (d: Date | string) => {
  const key = istDay(d);
  if (key === istDay(new Date())) return "Today";
  if (key === istDay(new Date(Date.now() + 864e5))) return "Tomorrow";
  return nice.format(new Date(d));
};
export const time = (d: Date | string) => clock.format(new Date(d));
export const toInput = (d: string) => `${istDay(d)}T${hm.format(new Date(d))}`;
export const fromInput = (v: string) => new Date(`${v}:00+05:30`).toISOString();

export function ago(d: string) {
  const min = Math.max(0, Math.round((Date.now() - +new Date(d)) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  if (min < 60 * 24) return `${Math.floor(min / 60)}h ago`;
  const days = Math.floor(min / 1440);
  return days < 30 ? `${days}d ago` : nice.format(new Date(d));
}
export const olderThanDay = (d: string) => Date.now() - +new Date(d) > 864e5;

/** Same times as the booking form on imaginum.in (and private.slots() in the database). */
export const SLOTS = [
  ["11:00 AM", "11:00"],
  ["1:00 PM", "13:00"],
  ["4:00 PM", "16:00"],
  ["6:00 PM", "18:00"],
  ["8:00 PM", "20:00"],
] as const;

/* Links -------------------------------------------------------------------- */
const enc = encodeURIComponent;
export const gmail = (to: string, subject: string, body: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`;
export function invite(c: { name: string; email: string; topic: string; format: string; phone: string; starts_at: string }) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const start = new Date(c.starts_at);
  const details = [c.topic && `Topic: ${c.topic}`, `Format: ${c.format}`, c.phone && `Phone: ${c.phone}`].filter(Boolean).join("\n");
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${enc(`Intro call: ${c.name} and Imaginum`)}&dates=${stamp(start)}/${stamp(new Date(+start + 18e5))}&details=${enc(details)}&add=${enc(c.email)}`;
}
/** Only ever link out to web addresses. */
export const safe = (url: string) => (/^https?:\/\//i.test(url) ? url : undefined);

/* Address bar: #/leads/<id> ------------------------------------------------ */
const onHash = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};
export function useRoute() {
  const hash = useSyncExternalStore(onHash, () => window.location.hash);
  const [page = "", id = ""] = hash.replace(/^#\/?/, "").split("/");
  return { page: page || "home", id: decodeURIComponent(id) };
}
export const go = (path: string) => (window.location.hash = `/${path}`);
