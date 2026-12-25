import test from "node:test";
import assert from "node:assert/strict";
import { agenda, leads, effectiveTime } from "../src/events.js";
import { reminders } from "../src/notify.js";
import { bundleCalendar } from "../src/calendar.js";
import { preview, encode } from "../src/backup.js";
import {
  migrate,
  dueList,
  atDay,
  between,
  pendingSubscriptions,
  mark,
  defaults,
} from "../src/engine.js";
import { demo, iso, local } from "../src/model.js";
const now = local("2026-12-24"),
  day = local("2026-12-31");
const b = {
  ...migrate(demo()[0]),
  price: 12,
  category: "Subscription",
  customReminder: false,
  nextDate: iso(day),
  billingDay: 31,
  demo: false,
  frequency: "Monthly",
  renewal: "auto",
  channel: "Visa 1234",
  purpose: "Work",
};
test("End date keeps coverage without adding a charge", () => {
  const x = { ...b, renewal: "end" };
  assert.equal(dueList([x], now).length, 0);
  assert.equal(atDay([x], day)[0].price, 0);
  assert.equal(agenda([x], now)[0].pending, true);
  assert.equal(agenda([x], local("2027-01-01"))[0].done, true);
  assert.equal(pendingSubscriptions([x], true, now).length, 0);
  assert.equal(mark(x, day, defaults).payments.length, 0);
});
test("Manual renewal advances only after payment, undo reopens one cycle", () => {
  const x = { ...b, renewal: "manual" };
  assert.equal(pendingSubscriptions([x], true, now).length, 0);
  assert.equal(between(x, now, local("2027-12-31")).length, 1);
  const y = mark(x, day, defaults, now);
  assert.equal(y.payments[0].channel, b.channel);
  assert.equal(iso(dueList([y], now)[0].date), "2027-01-31");
  assert.equal(iso(dueList([{ ...y, payments: [] }], now)[0].date), iso(day));
});
test("Snoozing and ignoring are per occurrence, including scheduled push", () => {
  const x = {
    ...b,
    frequency: "Yearly",
    decisions: { [iso(day)]: "2026-12-25" },
  };
  assert.equal(agenda([x], now)[0].sleeping, true);
  assert.equal(reminders([x], now).length, 0);
  assert.equal(reminders([x], local("2026-12-25")).length, 1);
  assert.equal(
    reminders([{ ...x, decisions: { [iso(day)]: "skip" } }], day).length,
    0,
  );
  assert.deepEqual(leads(x, day), [14, 7, 1, 0]);
  assert.equal(agenda([{ ...x, muted: true }], now).length, 0);
  assert.equal(agenda([b], now, { enabled: false })[0].pending, false);
});
test("Calendar export uses real dates, multiple alarms and stable identifiers", () => {
  const x = { ...b, frequency: "Monthly", isTrial: false };
  const { file, updates } = bundleCalendar(
    [x, { ...x, id: 99, renewal: "end" }],
    {},
    true,
    now,
  );
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 2);
  assert.equal(file.match(/BEGIN:VALARM/g).length, 6);
  assert.match(file.replace(/\r\n /g, ""), /20270228T090000,20270331T090000/);
  const saved = { ...x, series: updates.get(x.id) };
  const updated = bundleCalendar(
    [saved],
    { time: "08:00" },
    true,
    now,
  ).updates.get(x.id);
  assert.equal(updated.uid, saved.series.uid);
  assert.equal(updated.sequence, 1);
  assert.equal(
    bundleCalendar([mark(x, day, defaults, now)], {}, true, now).file.includes(
      "20261231T090000",
    ),
    false,
  );
});
test("JSON roundtrip stores lifecycle data and budget without changing old subscriptions", () => {
  const cfg = { ...defaults, budgets: { USD: 300 } };
  const x = {
    ...b,
    decisions: { [iso(day)]: "skip" },
    changes: [{ on: iso(now), currency: "USD", price: 3 }],
    manageUrl: "https://example.org/",
  };
  const r = preview(encode([x], cfg), false, []);
  assert.equal(r.config.budgets.USD, 300);
  assert.deepEqual(r.rows[0].decisions, x.decisions);
  assert.equal(r.rows[0].changes.length, 1);
  assert.equal(preview(encode(demo(), defaults), false, []).rows.length, 20);
  assert.throws(() =>
    preview(
      encode([{ ...x, manageUrl: "javascript:invalid" }], cfg),
      false,
      [],
    ),
  );
});
test("quiet hours use the same calendar day", () => {
  assert.equal(effectiveTime("23:30"), "08:00");
  assert.equal(effectiveTime("05:30"), "08:00");
  assert.equal(effectiveTime("09:30"), "09:30");
  assert.equal(effectiveTime("23:30", { quietStart: "08:00" }), "23:30");
});
