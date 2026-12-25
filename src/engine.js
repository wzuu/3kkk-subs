import Decimal from "decimal.js";
import { today, local, iso, start } from "./model.js";
import snapshot from "./rates.json" with { type: "json" };
export const currencies = [
  "USD",
  "CNY",
  "HKD",
  "EUR",
  "JPY",
  "GBP",
  "SGD",
  ...Object.keys(snapshot.rates).filter(
    (c) => !["CNY", "HKD", "EUR", "JPY", "GBP", "SGD"].includes(c),
  ),
];
export const frequencies = [
  "Monthly",
  "Yearly",
  "Weekly",
  "Biweekly",
  "Quarterly",
  "Semiannual",
  "Once",
  "Custom",
];
export const spans = { Monthly: 1, Yearly: 12, Quarterly: 3, Semiannual: 6 };
export const defaults = {
  base: "USD",
  rates: { ...snapshot.rates, USD: 1 },
  date: snapshot.date,
  manual: {},
  auto: false,
};
export const places = (c) => (["JPY", "KRW", "ISK"].includes(c) ? 0 : 2);
export const rate = (config, c) => config.manual[c] ?? config.rates[c];
const formats = new Map();
export function display(value, c = "USD") {
  if (!formats.has(c))
    formats.set(
      c,
      new Intl.NumberFormat("en-US", { style: "currency", currency: c }),
    );
  return formats.get(c).format(Number(value)).replace("CN¥", "¥");
}
export function converted(b, config) {
  const c = b.currency || "USD";
  const fx = b.fx || config;
  return new Decimal(b.price)
    .times(rate(fx, config.base))
    .div(rate(fx, c))
    .toDecimalPlaces(places(config.base));
}
export function aggregate(items, config) {
  return items
    .reduce((s, b) => s.plus(converted(b, config)), new Decimal(0))
    .toNumber();
}
export function plusDays(d, n) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
const serial = (d) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
export const gap = (a, b) => serial(a) - serial(b);
const monthNumber = (d) => d.getFullYear() * 12 + d.getMonth();
export const inMonth = (d, day) =>
  new Date(
    d.getFullYear(),
    d.getMonth(),
    Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()),
  );
const step = (b) =>
  b.frequency === "Weekly"
    ? 7
    : b.frequency === "Biweekly"
      ? 14
      : b.interval || 1;
export function manualTarget(b) {
  const base = { ...b, renewal: "auto", demo: false };
  let d = local(b.nextDate);
  while (d && paidOn(b, d)) d = nextFrom(base, plusDays(d, 1));
  return d;
}
export function occurs(b, d) {
  if (b.canceled || b.archived || b.paused) return false;
  if (b.renewal === "end") return false;
  if (b.renewal === "manual") return +manualTarget(b) === +d;
  const first = local(b.nextDate);
  if (d < first && !b.demo) return false;
  if (b.frequency === "Once") return +d === +first;
  const months = spans[b.frequency];
  return months
    ? (monthNumber(d) - monthNumber(first)) % months === 0 &&
        +inMonth(d, b.billingDay) === +d
    : gap(d, first) % step(b) === 0;
}
export function nextFrom(b, from = today) {
  if (b.canceled || b.paused || b.archived || b.renewal === "end") return null;
  if (b.renewal === "manual") {
    const target = manualTarget(b);
    return target && target >= from ? target : null;
  }
  const first = local(b.nextDate);
  if (b.frequency === "Once") return from <= first ? first : null;
  const months = spans[b.frequency];
  if (!months)
    return plusDays(
      first,
      Math.max(0, Math.ceil(gap(from, first) / step(b))) * step(b),
    );
  const delta = monthNumber(from) - monthNumber(first);
  let n = Math.ceil(delta / months) * months;
  if (!b.demo) n = Math.max(0, n);
  let d = inMonth(start(first, n), b.billingDay);
  if (d < from) d = inMonth(start(first, n + months), b.billingDay);
  return d;
}
export const paidOn = (b, d) => b.payments?.find((p) => p.due === iso(d));
export function migrate(b) {
  const v = { ...b, currency: b.currency || "USD", payments: b.payments || [] };
  if (b.paid) {
    const due = iso(inMonth(local(b.paid + "-01"), b.billingDay));
    if (!v.payments.some((p) => p.due === due))
      v.payments = [
        ...v.payments,
        {
          due,
          paidAt: due,
          price: b.price,
          currency: v.currency,
          name: b.name,
          legacy: true,
        },
      ];
    delete v.paid;
  }
  return v;
}
export function unpaidFrom(b, now = today) {
  const first = local(b.nextDate);
  return first < now ? first : now;
}
export function mark(b, d, config, now = today) {
  if (
    paidOn(b, d) ||
    b.renewal === "end" ||
    b.canceled ||
    b.paused ||
    b.archived ||
    !occurs(b, d)
  )
    return b;
  const p = {
    due: iso(d),
    paidAt: iso(now),
    channel: b.channel,
    purpose: b.purpose,
    price: b.price,
    currency: b.currency || "USD",
    name: b.name,
    fx: { rates: { ...config.rates, ...config.manual }, manual: {} },
  };
  return { ...b, isTrial: false, payments: [...(b.payments || []), p] };
}
export const trialOn = (b, d) =>
  b.isTrial && iso(d) === b.nextDate && !paidOn(b, d);
// Settled dates retain their payment snapshot even after a bill is paused or archived.
export function eventOn(b, d) {
  const p = paidOn(b, d);
  if (p) return { ...b, ...p, settled: true };
  if (b.canceled || b.archived || b.paused) return;
  if (b.renewal === "end")
    return b.nextDate === iso(d) ? { ...b, expiry: true, price: 0 } : undefined;
  return occurs(b, d) ? b : undefined;
}
export function atDay(bills, d) {
  return bills.flatMap((b) => eventOn(b, d) ?? []);
}
// Iterate only outstanding charges. Expiry-only events carry no forecast cost.
function* charges(b, from, end) {
  for (
    let date = nextFrom(b, from);
    date && (!end || date < end);
    date = nextFrom(b, plusDays(date, 1))
  ) {
    if (!paidOn(b, date)) yield { ...b, date, isTrial: trialOn(b, date) };
  }
}
export function between(b, from, end) {
  return Array.from(charges(b, from, end));
}
export function overdueCharge(b, now = today) {
  if (b.demo || b.nextDate >= iso(now)) return;
  const rows = Array.from(charges(b, local(b.nextDate), now));
  if (rows.length) return { ...rows[0], overdue: true, missed: rows.length };
}
export function dueList(bills, now = today) {
  const rows = [];
  for (const b of bills) {
    const past = overdueCharge(b, now);
    if (past) rows.push(past);
    const next = charges(b, now).next().value;
    if (next) rows.push(next);
  }
  return rows.sort((a, b) => a.date - b.date);
}
export function paidHistory(bills) {
  return bills
    .flatMap((b) => b.payments.map((p) => ({ ...p, billId: b.id })))
    .sort(
      (a, b) => b.paidAt.localeCompare(a.paidAt) || b.due.localeCompare(a.due),
    );
}

export const rollingEnd = (now = today) =>
  inMonth(start(now, 12), now.getDate());
export function pendingSubscriptions(bills, annual, now = today) {
  const end = annual ? rollingEnd(now) : start(now, 1);
  return bills
    .filter((b) => b.category === "Subscription" && b.renewal !== "manual")
    .flatMap((b) => between(b, unpaidFrom(b, now), end));
}

export function followingCharge(b, last) {
  const d = local(last),
    months = spans[b.frequency];
  if (!last || !Number.isFinite(+d) || b.frequency === "Once") return "";
  return iso(
    months
      ? inMonth(start(d, months), b.billingDay)
      : plusDays(d, Math.max(1, Number(step(b)) || 1)),
  );
}
