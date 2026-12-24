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
export function display(value, c = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: c,
  }).format(Number(value));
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
export function occurs(b, d) {
  if (b.archived || b.paused) return false;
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
  if (b.paused || b.archived) return null;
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
export function mark(b, d, config, now = today) {
  if (paidOn(b, d)) return b;
  const p = {
    due: iso(d),
    paidAt: iso(now),
    price: b.price,
    currency: b.currency || "USD",
    name: b.name,
    fx: { rates: { ...config.rates, ...config.manual }, manual: {} },
  };
  return { ...b, isTrial: false, payments: [...(b.payments || []), p] };
}
export const trialOn = (b, d) =>
  b.isTrial && iso(d) === b.nextDate && !paidOn(b, d);
export function atDay(bills, d) {
  return bills.flatMap((b) => {
    const p = paidOn(b, d);
    if (p) return [{ ...b, ...p, settled: true }];
    return occurs(b, d) ? [b] : [];
  });
}
export function between(b, from, end) {
  const out = [];
  for (
    let d = nextFrom(b, from);
    d && d < end;
    d = nextFrom(b, plusDays(d, 1))
  ) {
    if (!paidOn(b, d)) out.push({ ...b, date: d, isTrial: trialOn(b, d) });
  }
  return out;
}
export function dueList(bills, now = today) {
  const items = [];
  for (const b of bills) {
    if (b.paused || b.archived) continue;
    const overdue = [];
    if (!b.demo) {
      for (
        let d = nextFrom(b, local(b.nextDate));
        d && d < now;
        d = nextFrom(b, plusDays(d, 1))
      ) {
        if (!paidOn(b, d)) {
          overdue.push({ ...b, date: d, isTrial: false });
          break;
        }
      }
    }
    if (overdue.length)
      items.push({ ...overdue[0], overdue: true, missed: overdue.length });
    let d = nextFrom(b, now);
    const paidThisMonth = b.payments.some(
      (p) => p.due.slice(0, 7) === iso(now).slice(0, 7),
    );
    while (d && paidOn(b, d)) d = nextFrom(b, plusDays(d, 1));
    if (d && (!paidThisMonth || d < start(now, 1)))
      items.push({ ...b, date: d, isTrial: trialOn(b, d) });
  }
  return items.sort((a, b) => a.date - b.date);
}
export function paidHistory(bills) {
  return bills
    .flatMap((b) => b.payments.map((p) => ({ ...p, billId: b.id })))
    .sort(
      (a, b) => b.paidAt.localeCompare(a.paidAt) || b.due.localeCompare(a.due),
    );
}
