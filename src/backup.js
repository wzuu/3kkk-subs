import Papa from "papaparse";
import { z } from "zod";
import {
  currencies,
  frequencies,
  migrate,
  places,
  inMonth,
  spans,
} from "./engine.js";
import { local, iso, today } from "./model.js";
const date = z
  .string()
  .regex(/^(19|20|21)\d\d-\d\d-\d\d$/)
  .refine((s) => iso(local(s)) === s);
const price = z.number().min(0).max(999999999);
const currency = z.enum(currencies);
const rate = z.number().positive().min(0.000001).max(10000000);
const rates = z
  .record(z.string(), rate)
  .refine((r) => r.USD === 1 && currencies.every((c) => r[c]));
const fx = z.object({
  rates,
  manual: z
    .record(z.string(), rate)
    .refine((m) =>
      Object.keys(m).every((c) => currencies.includes(c) && c !== "USD"),
    ),
});
export const preferences = fx.extend({
  base: currency,
  date,
  auto: z.boolean(),
});
const name = z.string().trim().min(1).max(100);
const payment = z.object({
  due: date,
  paidAt: date,
  name,
  price,
  currency,
  fx: fx.optional(),
  legacy: z.boolean().optional(),
});
export const bill = z
  .object({
    id: z.number().int().nonnegative(),
    name,
    price,
    currency: currency.default("USD"),
    frequency: z.enum(frequencies),
    interval: z.number().int().min(1).max(3650).default(1),
    billingDay: z.number().int().min(1).max(31),
    nextDate: date,
    category: z.enum(["Subscription", "Bill", "Utility"]),
    notes: z.string().max(10000).default(""),
    icon: z.string().regex(/^[a-z0-9_-]{1,70}$/),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    isTrial: z.boolean(),
    remindBeforeDays: z.number().int().min(0).max(365),
    website: z.string().max(255).optional(),
    image: z
      .string()
      .max(100000)
      .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/)
      .optional(),
    payments: z.array(payment).default([]),
    paid: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[012])$/)
      .optional(),
    paused: z.boolean().optional(),
    demo: z.boolean().optional(),
    archived: z.boolean().optional(),
  })
  .refine(
    (b) =>
      Number(b.price.toFixed(places(b.currency))) === b.price &&
      (!spans[b.frequency] ||
        iso(inMonth(local(b.nextDate), b.billingDay)) === b.nextDate) &&
      new Set(b.payments.map((p) => p.due)).size === b.payments.length,
  );
const headers = [
  "name",
  "price",
  "currency",
  "frequency",
  "nextDate",
  "billingDay",
  "category",
  "interval",
  "isTrial",
  "remindBeforeDays",
  "notes",
  "icon",
  "color",
  "website",
  "paused",
  "demo",
];
const safeText = (x) =>
  typeof x === "string" && /^[=+\-@\t\r'＝＋－＠]/.test(x) ? "'" + x : x;
export function encode(bills, config, csv = false) {
  if (!csv)
    return JSON.stringify(
      {
        version: 2,
        app: "subs.3kkk.cn",
        exportedAt: iso(today),
        config,
        bills,
      },
      null,
      2,
    );
  return (
    "\ufeff" +
    Papa.unparse([
      headers,
      ...bills
        .filter((x) => !x.archived)
        .map((b) => headers.map((k) => safeText(b[k] ?? ""))),
    ])
  );
}
const bool = (v) =>
  z.enum(["true", "false", ""]).parse((v || "").toLowerCase()) === "true";
function readCSV(text) {
  const data = Papa.parse(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  if (
    data.errors.length ||
    !["name", "price", "nextDate"].every((k) => data.meta.fields.includes(k))
  )
    throw Error();
  return data.data.map((r, i) => {
    if (!r.price.trim()) throw Error();
    return {
      id: Date.now() + i,
      name: r.name.replace(/^'/, ""),
      price: Number(r.price),
      currency: r.currency || "USD",
      nextDate: r.nextDate,
      billingDay: Number(r.billingDay || r.nextDate.slice(-2)),
      frequency: r.frequency || "Monthly",
      category: r.category || "Subscription",
      interval: Number(r.interval || 1),
      isTrial: bool(r.isTrial),
      paused: bool(r.paused),
      demo: bool(r.demo),
      remindBeforeDays: Number(r.remindBeforeDays || 3),
      color: r.color || "#5470ab",
      icon: r.icon || "custom",
      notes: r.notes?.replace(/^'/, "") || "",
      website: r.website?.replace(/^'/, "") || "",
    };
  });
}
export function preview(text, csv, existing) {
  const raw = csv ? readCSV(text) : JSON.parse(text);
  const decoded = Array.isArray(raw) ? { bills: raw } : raw;
  const config = decoded.config ? preferences.parse(decoded.config) : null;
  const rows = z.array(bill).max(3000).parse(decoded.bills).map(migrate);
  const key = (b) =>
    JSON.stringify([
      b.name.trim().toLowerCase(),
      b.price,
      b.currency,
      b.nextDate,
      b.frequency,
      b.interval || 1,
      !!b.archived,
    ]);
  const keys = new Set(existing.map(key)),
    ids = new Set(existing.map((b) => b.id)),
    allIds = new Set();
  let unique = [];
  for (const row of rows) {
    if (allIds.has(row.id)) throw Error();
    allIds.add(row.id);
    if (keys.has(key(row))) continue;
    keys.add(key(row));
    let id = row.id;
    while (ids.has(id)) id = Date.now() + Math.floor(Math.random() * 1000000);
    ids.add(id);
    unique.push({ ...row, id });
  }
  return { rows, unique, config };
}
export function saveFile(bills, config, csv) {
  const a = document.createElement("a");
  a.download = "三块订阅-" + iso(today) + (csv ? ".csv" : ".json");
  a.href = URL.createObjectURL(
    new Blob([encode(bills, config, csv)], {
      type: csv ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
