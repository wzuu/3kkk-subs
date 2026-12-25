import { ask, inform } from "./decision.js";
import { iso, local } from "./model.js";
import { plusDays } from "./engine.js";
const signature = (b) =>
  JSON.stringify([
    b.nextDate,
    b.remindBeforeDays,
    b.name,
    Number(b.price),
    b.currency,
    b.frequency,
    b.billingDay,
    b.interval || 1,
    b.renewal || "auto",
    !!b.isTrial,
  ]);
export function calendarStatus(b) {
  if (!b.calendar || b.calendar.status === "none") return "none";
  return signature(b) === b.calendar.signature ? b.calendar.status : "outdated";
}
export function exportInfo(b) {
  const old = b.calendar;
  return {
    uid:
      old?.uid ||
      (b.series && "trial-" + b.series.uid) ||
      crypto.randomUUID() + "@subs.3kkk.cn",
    signature: signature(b),
    status: calendarStatus(b) === "confirmed" ? "confirmed" : "exported",
    sequence: old ? old.sequence + Number(old.signature !== signature(b)) : 0,
  };
}
const stamp = (d) => iso(d).replaceAll("-", "");
const escapeText = (s) => s.replace(/[\\,;]/g, "\\$&").replace(/[\r\n]/g, " ");
function fold(line) {
  let out = "",
    n = 0;
  for (const c of line) {
    const bytes = new TextEncoder().encode(c).length;
    if (n + bytes > 75) {
      out += "\r\n ";
      n = 1;
    }
    out += c;
    n += bytes;
  }
  return out;
}
export function eventText(b, info, zh) {
  const name = escapeText(b.name),
    date = local(b.nextDate);
  const price = escapeText(
    Number(b.price).toLocaleString(zh ? "zh-CN" : "en-US", {
      style: "currency",
      currency: b.currency,
      currencyDisplay: "code",
    }),
  );
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//3KKK Subscriptions//EN",
    "BEGIN:VEVENT",
    "UID:" + info.uid,
    "SEQUENCE:" + info.sequence,
    "DTSTAMP:" +
      new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
      "Z",
    "DTSTART;VALUE=DATE:" + stamp(date),
    "DTEND;VALUE=DATE:" + stamp(plusDays(date, 1)),
    "SUMMARY:" + name + (zh ? " 试用到期" : " trial ends"),
    "DESCRIPTION:" +
      (zh
        ? "如不续订请提前在服务商处取消。续费金额 "
        : "Cancel with the provider before renewal. Renews at ") +
      price,
    "BEGIN:VALARM",
    "TRIGGER:" +
      (b.remindBeforeDays ? "-P" + b.remindBeforeDays + "D" : "PT0S"),
    "ACTION:DISPLAY",
    "DESCRIPTION:" + name + (zh ? " 试用到期提醒" : " trial reminder"),
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
export function downloadCalendar(b, info, zh) {
  const file = eventText(b, info, zh);
  const a = document.createElement("a");
  a.download = b.name.replace(/[\\/:]/g, "-") + ".ics";
  a.href = URL.createObjectURL(
    new Blob([file], { type: "text/calendar;charset=utf-8" }),
  );
  document.body.append(a);
  try {
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
}

import { today, iso as dayId } from "./model.js";
import {
  occurrences,
  leads,
  kind,
  eventName,
  effectiveTime,
} from "./events.js";
import { rollingEnd } from "./engine.js";
export function planEvents(b, prefs = {}, now = today) {
  const dates = occurrences(b, now, rollingEnd(now)).filter(
    (d) => b.decisions?.[iso(d)] !== "skip",
  );
  const groups = new Map();
  for (const d of dates) {
    const type = kind(b, d),
      alarms = leads(b, d, prefs.policy, prefs.offsets);
    if (!groups.has(type)) groups.set(type, { type, alarms, dates: [] });
    groups.get(type).dates.push(d);
  }
  return [...groups.values()];
}
export function seriesInfo(b, groups, prefs = {}) {
  const old = b.series;
  const signature = JSON.stringify([
    b.name,
    b.currency,
    b.price,
    b.nextDate,
    b.frequency,
    b.billingDay,
    b.interval,
    b.renewal,
    b.isTrial,
    groups.map((g) => [
      g.type,
      g.alarms,
      iso(g.dates[0]),
      iso(g.dates.at(-1)),
      g.dates.length,
    ]),
    effectiveTime(prefs.time, prefs.policy),
  ]);
  return {
    signature,
    uid: old?.uid || crypto.randomUUID() + "@subs.3kkk.cn",
    sequence: old ? old.sequence + Number(old.signature !== signature) : 0,
    status: old?.signature === signature ? old.status : "exported",
  };
}
export function bundleCalendar(bills, prefs = {}, zh = true, now = today) {
  const events = [],
    updates = new Map(),
    t = (en, cn) => (zh ? cn : en);
  for (const b of bills) {
    const groups = planEvents(b, prefs, now);
    if (!groups.length) continue;
    const info = seriesInfo(b, groups, prefs);
    updates.set(b.id, info);
    for (const g of groups) {
      const title = escapeText(
        b.name + " · " + eventName({ b, type: g.type }, t),
      );
      const time =
        effectiveTime(prefs.time, prefs.policy).replace(":", "") + "00";
      const at = (d) => stamp(d) + "T" + time;
      const [first, ...others] = g.dates;
      const uid =
        g.type === "trial" && b.calendar
          ? b.calendar.uid
          : g.type + "-" + info.uid;
      const sequence =
        info.sequence +
        (g.type === "trial" && b.calendar ? b.calendar.sequence + 1 : 0);
      events.push(
        "BEGIN:VEVENT",
        "UID:" + uid,
        "SEQUENCE:" + sequence,
        "DTSTAMP:" +
          new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
          "Z",
        "DTSTART:" + at(first),
        "DURATION:PT15M",
        "SUMMARY:" + title,
      );
      if (others.length) events.push("RDATE:" + others.map(at).join(","));
      if (b.renewal !== "end")
        events.push("DESCRIPTION:" + escapeText(b.currency + " " + b.price));
      for (const n of g.alarms)
        events.push(
          "BEGIN:VALARM",
          "TRIGGER:" + (n ? "-P" + n + "D" : "PT0S"),
          "ACTION:DISPLAY",
          "DESCRIPTION:" + title,
          "END:VALARM",
        );
      events.push("END:VEVENT");
    }
  }
  return {
    updates,
    file: [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//3KKK Subscriptions//EN",
      ...events,
      "END:VCALENDAR",
      "",
    ]
      .map(fold)
      .join("\r\n"),
  };
}
export async function exportBundle(bills, prefs, zh, save) {
  if (
    bills.some((b) => b.series || b.calendar) &&
    !(await ask(
      zh
        ? "重复导入可能产生重复提醒。请先删除旧日历事件，再导入新文件。继续吗？"
        : "Remove old events before importing again to avoid duplicates. Continue?",
    ))
  )
    return;
  const { updates, file } = bundleCalendar(bills, prefs, zh);
  if (!updates.size)
    return inform(
      zh
        ? "未来 12 个月没有可导出的事件。"
        : "No events in the next 12 months.",
    );
  const a = document.createElement("a");
  a.download = "3kkk-" + iso(today) + ".ics";
  a.href = URL.createObjectURL(
    new Blob([file], { type: "text/calendar;charset=utf-8" }),
  );
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  save(updates);
}
