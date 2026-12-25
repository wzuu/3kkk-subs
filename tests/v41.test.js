import { test } from "node:test";
import assert from "node:assert/strict";

import { local, iso, demo } from "../src/model.js";
import {
  defaults,
  aggregate,
  mark,
  between,
  dueList,
  migrate,
  atDay,
  pendingSubscriptions,
} from "../src/engine.js";
import { calendarStatus, eventText, exportInfo } from "../src/calendar.js";
import { preview, encode } from "../src/backup.js";
import { reminders } from "../src/notify.js";
const now = local("2026-12-24");
const b = migrate({
  ...demo()[0],
  demo: false,
  name: "QA",
  billingDay: 31,
  nextDate: "2026-12-31",
  price: 15.99,
  category: "Subscription",
  isTrial: true,
});
test("paid current period leaves 11 charges and a visible January renewal", () => {
  const paid = mark(b, local(b.nextDate), defaults, now);
  const sum = (x, annual) =>
    aggregate(pendingSubscriptions([x], annual, now), defaults);
  assert.equal(sum(b, true), 191.88);
  assert.equal(sum(paid, false), 0);
  assert.equal(sum(paid, true), 175.89);
  assert.equal(iso(dueList([paid], now)[0].date), "2027-01-31");
  assert.deepEqual(
    pendingSubscriptions([paid], true, now)
      .slice(0, 3)
      .map((x) => iso(x.date)),
    ["2027-01-31", "2027-02-28", "2027-03-31"],
  );
  assert.equal(sum({ ...b, frequency: "Yearly" }, true), 15.99);
  assert.equal(sum({ ...b, price: 10, currency: "CNY" }, true), 17.88);
  assert.equal(sum({ ...b, category: "Bill" }, true), 0);
  assert.equal(dueList([{ ...paid, frequency: "Once" }], now).length, 0);
});
test("ICS export is stable, folded, has one alarm and updates when details change", () => {
  const first = { ...b, name: "QA,;\\" + "订阅".repeat(42) };
  const info = exportInfo(first);
  const exported = { ...first, calendar: info };
  assert.equal(calendarStatus(exported), "exported");
  assert.deepEqual(exportInfo(exported), info);
  const changed = { ...exported, nextDate: "2027-01-05", remindBeforeDays: 1 };
  assert.equal(calendarStatus(changed), "outdated");
  const updated = exportInfo(changed);
  assert.equal(updated.uid, info.uid);
  assert.equal(updated.sequence, 1);
  assert.notEqual(exportInfo({ ...b, id: 10 }).uid, info.uid);
  const text = eventText(exported, info, true);
  assert.ok(text.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  assert.equal(text.match(/BEGIN:VALARM/g).length, 1);
  assert.ok(
    text.includes("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101"),
  );
  assert.ok(text.includes("TRIGGER:-P3D"));
  assert.ok(text.includes("SEQUENCE:0"));
});
test("cancellation persists separately from payment history and mute only affects reminders", () => {
  const paid = mark(b, local(b.nextDate), defaults, now);
  const canceled = {
    ...paid,
    canceled: true,
    paused: true,
    calendar: { ...exportInfo(paid), status: "confirmed" },
  };
  for (const csv of [false, true]) {
    const out = preview(encode([canceled], defaults, csv), csv, []).unique[0];
    assert.equal(out.canceled, true);
    assert.equal(dueList([out], now).length, 0);
    assert.equal(pendingSubscriptions([out], true, now).length, 0);
    assert.equal(reminders([out], now, [7]).length, 0);
    if (!csv) {
      assert.equal(out.payments.length, 1);
      assert.equal(calendarStatus(out), "confirmed");
      assert.equal(atDay([out], local(b.nextDate))[0].settled, true);
    }
  }
  const muted = { ...b, muted: true };
  assert.equal(reminders([muted], now, [7]).length, 0);
  assert.equal(between(muted, now, local("2027-01-01")).length, 1);
});
