import { leads } from "./events.js";
import { iso, local } from "./model.js";
import { eventOn, gap, plusDays } from "./engine.js";
export function reminders(bills, day, offsets = [], policy = {}) {
  if (policy.enabled === false) return [];
  const hits = [],
    now = iso(day);
  for (const b of bills) {
    if (b.muted || b.canceled || b.paused || b.archived) continue;
    const days = new Set([
      ...leads(b, local(b.nextDate), policy, offsets),
      ...leads({ ...b, isTrial: false }, local(b.nextDate), policy, offsets),
    ]);
    for (const [key, action] of Object.entries(b.decisions || {}))
      if (action === now) days.add(gap(local(key), day));
    for (const n of [...days].sort((a, b) => a - b)) {
      const d = plusDays(day, n),
        key = iso(d),
        a = b.decisions?.[key];
      if (
        a === "skip" ||
        a > now ||
        !(leads(b, d, policy, offsets).includes(n) || a === now)
      )
        continue;
      const event = eventOn(b, d);
      if (event && !event.settled) {
        hits.push({ ...b, date: key, days: n });
        break;
      }
    }
  }
  return hits.sort((a, b) => a.days - b.days);
}
export function clock(ms, zone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(ms);
  const value = (k) => parts.find((x) => x.type === k).value;
  return {
    date: local(value("year") + "-" + value("month") + "-" + value("day")),
    minutes: +value("hour") * 60 + +value("minute"),
  };
}
export function nextAlarm(seconds, prefs) {
  const { minutes } = clock(seconds * 1000, prefs.zone);
  const delta = (prefs.minutes - minutes + 1440) % 1440 || 1440;
  return Math.floor(seconds / 60) * 60 + 60 * delta;
}
