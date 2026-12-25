import { agenda } from "./events.js";
import { local } from "./model.js";
import { defaults } from "./engine.js";
export function reminders(bills, day, offsets = [], policy = {}) {
  if (policy.enabled === false) return [];
  return agenda(bills, day, policy, defaults, offsets)
    .filter((x) => x.pending)
    .map((x) => ({ ...x.b, date: x.key, days: x.days }))
    .sort((a, b) => a.days - b.days);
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
