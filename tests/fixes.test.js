import { test } from "node:test";
import assert from "node:assert/strict";
import { local, iso } from "../src/model.js";
import {
  migrate,
  pendingSubscriptions,
  overdueCharge,
  mark,
  defaults,
  aggregate,
} from "../src/engine.js";
import { reminders } from "../src/notify.js";
import { agenda } from "../src/events.js";
import { calendarStatus, exportInfo } from "../src/calendar.js";
import { preview, encode } from "../src/backup.js";

const bill = migrate({
  id: 1,
  name: "QA",
  price: 15.99,
  currency: "USD",
  frequency: "Monthly",
  interval: 1,
  billingDay: 1,
  nextDate: "2026-12-01",
  category: "Subscription",
  notes: "",
  icon: "custom",
  color: "#5470ab",
  isTrial: false,
  remindBeforeDays: 3,
  payments: [],
  demo: false,
  renewal: "auto",
});

test("daily reminders include intervening days and overdue charges", () => {
  const due = migrate({
    ...bill,
    billingDay: 27,
    nextDate: "2026-12-27",
  });
  const gapDay = local("2026-12-25");
  assert.equal(agenda([due], gapDay)[0].pending, true);
  assert.equal(reminders([due], gapDay).length, 1);
  assert.equal(reminders([due], gapDay)[0].days, 2);
  const overdueDay = local("2026-12-28");
  assert.equal(agenda([due], overdueDay)[0].pending, true);
  assert.equal(reminders([due], overdueDay).length, 1);
  assert.ok(reminders([due], overdueDay)[0].days < 0);
});

test("remaining totals include unpaid charges before today", () => {
  const today = local("2026-12-25");
  const remaining = pendingSubscriptions([bill], false, today);
  assert.equal(remaining.length, 1);
  assert.equal(iso(remaining[0].date), "2026-12-01");
  assert.equal(aggregate(remaining, defaults), 15.99);
  const annual = pendingSubscriptions([bill], true, today);
  assert.equal(iso(annual[0].date), "2026-12-01");
});

test("overdueCharge counts every missed unpaid period", () => {
  const row = overdueCharge(bill, local("2026-12-25"));
  assert.equal(row.missed, 1);
  const later = overdueCharge(
    { ...bill, nextDate: "2026-10-01", billingDay: 1 },
    local("2026-12-25"),
  );
  assert.equal(later.missed, 3);
  assert.equal(iso(later.date), "2026-10-01");
});

test("mark records only scheduled unpaid occurrences", () => {
  const today = local("2026-12-25");
  assert.equal(mark(bill, today, defaults, today).payments.length, 0);
  assert.equal(
    mark(bill, local("2026-12-01"), defaults, today).payments.length,
    1,
  );
});

test("trial calendar confirmation expires when schedule fields change", () => {
  const trial = {
    ...bill,
    isTrial: true,
    nextDate: "2026-12-31",
    billingDay: 31,
  };
  const confirmed = {
    ...trial,
    calendar: { ...exportInfo(trial), status: "confirmed" },
  };
  assert.equal(calendarStatus(confirmed), "confirmed");
  assert.equal(
    calendarStatus({ ...confirmed, frequency: "Yearly" }),
    "outdated",
  );
  assert.equal(calendarStatus({ ...confirmed, billingDay: 15 }), "outdated");
  assert.equal(calendarStatus({ ...confirmed, renewal: "manual" }), "outdated");
});

test("merge treats canceled or renewal-only differences as the same bill", () => {
  const existing = [{ ...bill, canceled: true, renewal: "manual" }];
  const incoming = encode([{ ...bill, canceled: false, renewal: "auto" }], defaults);
  assert.equal(preview(incoming, false, existing).unique.length, 0);
});
