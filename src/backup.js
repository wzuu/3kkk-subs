import Papa from "papaparse";
import { z } from "zod/mini";
import {
  currencies,
  frequencies,
  migrate,
  places,
  inMonth,
  spans,
} from "./engine.js";
import { local, iso, today } from "./model.js";
import { date, price, currency, fx, preferences } from "./preferences.js";
export { preferences };
const name = z
  .string()
  .check(z.trim())
  .check(z.minLength(1))
  .check(z.maxLength(100));
const payment = z.object({
  due: date,
  paidAt: date,
  channel: z.optional(z.string().check(z.maxLength(40))),
  purpose: z.optional(z.string().check(z.maxLength(40))),
  name,
  price,
  currency,
  fx: z.optional(fx),
  legacy: z.optional(z.boolean()),
});
export const bill = z
  .object({
    id: z.int().check(z.nonnegative()),
    name,
    price,
    currency: z._default(currency, "USD"),
    frequency: z.enum(frequencies),
    interval: z._default(z.int().check(z.gte(1)).check(z.lte(3650)), 1),
    billingDay: z.int().check(z.gte(1)).check(z.lte(31)),
    nextDate: date,
    category: z.enum(["Subscription", "Bill", "Utility"]),
    notes: z._default(z.string().check(z.maxLength(10000)), ""),
    icon: z.string().check(z.regex(/^[a-z0-9_-]{1,70}$/)),
    color: z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/)),
    isTrial: z.boolean(),
    remindBeforeDays: z.int().check(z.gte(0)).check(z.lte(365)),
    website: z.optional(z.string().check(z.maxLength(255))),
    image: z.optional(
      z
        .string()
        .check(z.maxLength(100000))
        .check(z.regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/)),
    ),
    payments: z._default(z.array(payment), []),
    paid: z.optional(z.string().check(z.regex(/^\d{4}-(0[1-9]|1[012])$/))),
    paused: z.optional(z.boolean()),
    canceled: z.optional(z.boolean()),
    muted: z.optional(z.boolean()),
    renewal: z.optional(z.enum(["auto", "manual", "end"])),
    channel: z.optional(z.string().check(z.maxLength(40))),
    purpose: z.optional(z.string().check(z.maxLength(40))),
    manageUrl: z.optional(
      z.union([
        z.literal(""),
        z
          .url()
          .check(z.maxLength(1024))
          .check(z.refine((x) => new URL(x).protocol === "https:")),
      ]),
    ),
    customReminder: z.optional(z.boolean()),
    decisions: z.optional(z.record(date, z.union([date, z.literal("skip")]))),
    changes: z.optional(
      z.array(z.object({ on: date, price, currency })).check(z.maxLength(200)),
    ),
    stopped: z.optional(date),
    created: z.optional(date),
    series: z.optional(
      z.object({
        uid: z.string().check(z.regex(/^[a-zA-Z0-9_-]+@subs[.]3kkk[.]cn$/)),
        signature: z.string().check(z.maxLength(1200)),
        sequence: z.int().check(z.nonnegative()),
        status: z.enum(["exported", "confirmed"]),
      }),
    ),
    calendar: z.optional(
      z.object({
        uid: z
          .string()
          .check(z.regex(/^[a-zA-Z0-9_-]+@subs[.]3kkk[.]cn$/))
          .check(z.maxLength(110)),
        status: z.enum(["exported", "confirmed", "none"]),
        signature: z.string().check(z.maxLength(350)),
        sequence: z.int().check(z.nonnegative()),
      }),
    ),
    demo: z.optional(z.boolean()),
    archived: z.optional(z.boolean()),
  })
  .check(
    z.refine(
      (b) =>
        Number(b.price.toFixed(places(b.currency))) === b.price &&
        (!spans[b.frequency] ||
          iso(inMonth(local(b.nextDate), b.billingDay)) === b.nextDate) &&
        new Set(b.payments.map((p) => p.due)).size === b.payments.length,
    ),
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
  "canceled",
  "muted",
  "demo",
  "renewal",
  "channel",
  "purpose",
  "manageUrl",
  "customReminder",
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
      canceled: bool(r.canceled),
      muted: bool(r.muted),
      demo: bool(r.demo),
      renewal: r.renewal || "auto",
      channel: r.channel?.replace(/^'/, "") || "",
      purpose: r.purpose?.replace(/^'/, "") || "",
      manageUrl: r.manageUrl || "",
      customReminder: r.customReminder ? bool(r.customReminder) : undefined,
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
  const rows = z
    .array(bill)
    .check(z.maxLength(3000))
    .parse(decoded.bills)
    .map(migrate);
  const key = (b) =>
    JSON.stringify([
      b.name.trim().toLowerCase(),
      b.price,
      b.currency,
      b.nextDate,
      b.frequency,
      b.interval || 1,
      !!b.archived,
      !!b.canceled,
      b.renewal || "auto",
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
