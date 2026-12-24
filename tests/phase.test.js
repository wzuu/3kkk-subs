import test from "node:test";
import assert from "node:assert/strict";
import { local, iso, demo } from "../src/model.js";
import {
  between,
  nextFrom,
  occurs,
  migrate,
  paidHistory,
  mark,
  aggregate,
  defaults,
  atDay,
  dueList,
  trialOn,
} from "../src/engine.js";
import { encode, preview } from "../src/backup.js";
const bill = migrate({
  ...demo()[0],
  demo: false,
  price: 1,
  category: "Subscription",
  nextDate: "2024-01-31",
  billingDay: 31,
});
function dates(b, from, to) {
  return between(b, local(from), local(to)).map((x) => iso(x.date));
}
test("month end and leap years", () => {
  assert.deepEqual(dates(bill, "2024-01-01", "2024-05-01"), [
    "2024-01-31",
    "2024-02-29",
    "2024-03-31",
    "2024-04-30",
  ]);
  const leap = {
    ...bill,
    nextDate: "2024-02-29",
    billingDay: 29,
    frequency: "Yearly",
  };
  assert.equal(iso(nextFrom(leap, local("2025-02-01"))), "2025-02-28");
  assert.equal(iso(nextFrom(leap, local("2028-02-01"))), "2028-02-29");
});
test("quarterly semiannual once and pause", () => {
  for (const [frequency, expected] of [
    ["Quarterly", "2024-04-30"],
    ["Semiannual", "2024-07-31"],
  ]) {
    const b = { ...bill, frequency };
    assert.equal(iso(nextFrom(b, local("2024-02-28"))), expected);
    assert(occurs(b, local(expected)));
  }
  assert.deepEqual(
    dates({ ...bill, frequency: "Once" }, "2024-01-01", "2026-01-01"),
    ["2024-01-31"],
  );
  assert(!nextFrom({ ...bill, paused: true }));
});
test("weekly repeated charges and DST", () => {
  for (const [frequency, count] of [
    ["Weekly", 4],
    ["Biweekly", 2],
    ["Custom", 4],
  ]) {
    const b = { ...bill, frequency, interval: 10 };
    assert.equal(dates(b, "2024-03-01", "2024-04-01").length, count);
  }
});
test("recorded prices, FX and paid dates stay fixed", () => {
  const now = local("2024-01-31"),
    config = { ...defaults, base: "CNY", manual: { CNY: 7 } };
  const paid = mark(
    { ...bill, frequency: "Weekly", isTrial: true },
    now,
    config,
    now,
  );
  assert.equal(paidHistory([mark(paid, now, config)]).length, 1);
  assert.equal(
    aggregate(atDay([{ ...paid, price: 8 }], now), {
      ...config,
      manual: { CNY: 9 },
    }),
    7,
  );
  assert.equal(dates(paid, "2024-01-31", "2024-03-01").length, 4);
  assert(!trialOn(paid, now));
  assert.equal(aggregate([{ price: 0.1 }, { price: 0.2 }], defaults), 0.3);
});
test("legacy migration and overdue handling", () => {
  const b = migrate({ ...bill, paid: "2024-02" });
  assert.equal(b.payments[0].due, "2024-02-29");
  assert(dueList([b], local("2024-03-01"))[0].overdue);
  assert(!dueList([{ ...b, paused: true }], local("2024-03-01")).length);
});
test("JSON and CSV preview, duplicate handling, escaped fields", () => {
  const bills = demo().map(migrate);
  bills[0].notes = '=SUM(A1)\n中文, "hello"';
  for (const csv of [false, true]) {
    const s = encode(bills, defaults, csv);
    const result = preview(s, csv, []);
    assert.equal(result.unique.length, 20);
    assert.equal(result.rows[0].notes, bills[0].notes);
    assert.equal(result.rows[0].demo, true);
    assert.equal(preview(s, csv, bills).unique.length, 0);
  }
  assert.throws(() => preview('[{"price":-1}]', false, []));
  assert.throws(() => preview("name,price,nextDate\nX,1,2026-02-30", true, []));
});
test("sorting and history after rate or currency changes", () => {
  const paid = mark(
    { ...bill, currency: "CNY", price: 70 },
    local(bill.nextDate),
    { ...defaults, manual: { CNY: 7 } },
  );
  const [restored] = preview(encode([paid], defaults), false, []).rows;
  assert.equal(
    aggregate(paidHistory([restored]), { ...defaults, manual: { CNY: 8 } }),
    10,
  );
  assert.equal(
    aggregate([restored], { ...defaults, manual: { CNY: 8 } }),
    8.75,
  );
});
test("reject invalid prices, schedules and currencies", () => {
  for (const patch of [
    { currency: "XXX" },
    { price: -1 },
    { price: 0.002 },
    { billingDay: 32 },
    { nextDate: "2025-02-30" },
    { frequency: "Custom", interval: 0 },
  ]) {
    assert.throws(() =>
      preview(encode([{ ...bill, ...patch }], defaults), false, []),
    );
  }
});
