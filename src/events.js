import { today, iso, local } from "./model.js";
import {
  gap,
  plusDays,
  between,
  overdueCharge,
  converted,
  defaults,
  trialOn,
} from "./engine.js";
export const standard = {
  trial: [3, 1],
  auto: [1],
  manual: [7, 3, 1],
  annual: [14, 7, 1],
  quietStart: "22:00",
  quietEnd: "08:00",
  large: 500,
  enabled: true,
  merge: true,
};
export function effectiveTime(value, policy = {}) {
  const { quietStart: start, quietEnd: end } = { ...standard, ...policy };
  const time = value || "09:00";
  if (!start || !end || start === end) return time;
  const quiet =
    start < end ? time >= start && time < end : time >= start || time < end;
  return quiet ? end : time;
}
export function kind(b, d) {
  if (trialOn(b, d)) return "trial";
  if (b.renewal === "end") return "end";
  if (b.renewal === "manual") return "manual";
  return b.frequency === "Yearly" ? "annual" : "auto";
}
export function leads(b, d, policy = {}, offsets = []) {
  const type = kind(b, d),
    p = { ...standard, ...policy };
  const use = b.customReminder === true;
  const selected = use
    ? [b.remindBeforeDays]
    : [
        ...p[type === "end" ? "manual" : type],
        ...(b.frequency === "Yearly" ? p.annual : []),
        ...(b.customReminder === undefined ? [b.remindBeforeDays] : []),
        ...offsets,
      ];
  return [...new Set([0, ...selected])]
    .filter(Number.isFinite)
    .sort((x, y) => y - x);
}
export function occurrences(b, from, end) {
  if (b.archived || b.paused || b.canceled) return [];
  if (b.renewal === "end") {
    const d = local(b.nextDate);
    return d >= from && d < end ? [d] : [];
  }
  return between(b, from, end).map((x) => x.date);
}
export function agenda(
  bills,
  now = today,
  policy = {},
  config = defaults,
  offsets = [],
) {
  const p = { ...standard, ...policy },
    out = [],
    date = iso(now);
  for (const b of bills) {
    if (b.archived || b.paused || b.canceled) continue;
    const dates = occurrences(
      b,
      now,
      plusDays(now, Math.max(30, b.remindBeforeDays || 0, ...offsets) + 1),
    );
    const overdue = overdueCharge(b, now);
    if (overdue) dates.unshift(overdue.date);
    if (b.renewal === "end" && b.nextDate < date)
      dates.unshift(local(b.nextDate));
    for (const d of dates) {
      const key = iso(d),
        days = gap(d, now),
        type = kind(b, d),
        action = b.decisions?.[key];
      const done = action === "skip" || (type === "end" && days < 0);
      const sleeping = !done && action > date;
      const big =
        p.large > 0 && type !== "end" && converted(b, config).gte(p.large);
      const times = leads(b, d, p, offsets);
      const pending =
        !done &&
        !sleeping &&
        p.enabled &&
        !b.muted &&
        (days <= times[0] || action === date);
      if (days > 30 && !pending && !sleeping) continue;
      const priority =
        days <= 0
          ? 0
          : days === 1 && type !== "auto"
            ? 1
            : big
              ? 2
              : type !== "auto"
                ? 3
                : 4;
      if (!b.muted || done)
        out.push({
          b,
          key,
          days,
          type,
          big,
          pending,
          done,
          sleeping,
          priority,
          action,
          times,
        });
    }
  }
  return out.sort((a, b) => a.days - b.days || a.priority - b.priority);
}
export function eventName(e, t) {
  if (e.type === "trial") return t("Trial ends", "试用到期");
  if (e.type === "end") return t("Access ends", "服务到期");
  if (e.type === "manual") return t("Manual renewal", "手动续费");
  if (e.type === "annual") return t("Annual renewal", "年度续费");
  if (e.b.frequency === "Once") return t("Payment due", "一次性付款");
  return t("Auto charge", "自动扣费");
}
