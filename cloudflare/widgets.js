import { iso, local } from "../src/model.js";
import {
  migrate,
  defaults,
  pendingSubscriptions,
  aggregate,
  display,
  overdueCharge,
  atDay,
} from "../src/engine.js";
import { agenda } from "../src/events.js";

export const desktop = "https://3kkk.cn";
export const cors = {
  "Access-Control-Allow-Origin": desktop,
  "Access-Control-Allow-Credentials": "true",
  Vary: "Origin",
};

export function summary(rows, prefs, query) {
  const now = local(query.get("today"));
  if (
    !Number.isFinite(+now) ||
    iso(now) !== query.get("today") ||
    Math.abs(+now - Date.now()) > 172800000
  )
    throw new RangeError("date");
  const bills = rows.filter((b) => !b.demo).map(migrate);
  const result = { date: iso(now) };
  if (query.has("badge"))
    result.badge = agenda(
      bills,
      now,
      prefs.policy,
      defaults,
      prefs.offsets,
    ).filter((r) => r.pending).length;
  if (query.has("search"))
    result.bills = bills
      .filter((b) => !b.archived)
      .map(({ id, name }) => ({ id, name }));
  if (query.has("card")) {
    const pending = pendingSubscriptions(bills, false, now).sort(
      (a, b) => a.date - b.date,
    );
    result.count = pending.length;
    result.pending = pending
      .slice(0, 2)
      .map(({ id, name, color, date, price, currency }) => ({
        id,
        name,
        color,
        date: iso(date),
        ...(query.has("amounts") ? { price, currency } : {}),
      }));
    if (query.has("amounts"))
      result.total = display(aggregate(pending, defaults), defaults.base);
  }
  const month = query.get("month");
  if (month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new RangeError("month");
    const day = local(month + "-01");
    const overdue = new Set(
      bills.flatMap((b) => {
        const e = overdueCharge(b, now);
        return e ? [iso(e.date)] : [];
      }),
    );
    result.month = month;
    result.days = {};
    for (; iso(day).slice(0, 7) === month; day.setDate(day.getDate() + 1)) {
      const items = atDay(bills, day);
      if (items.length)
        result.days[iso(day)] = overdue.has(iso(day))
          ? "late"
          : items.some((i) => !i.settled && !i.expiry)
            ? "due"
            : items.some((i) => i.expiry)
              ? "expiry"
              : "paid";
    }
  }
  return result;
}
