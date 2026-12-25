import test from "node:test";
import assert from "node:assert/strict";
import {
  between,
  atDay,
  mark,
  migrate,
  defaults,
  dueList,
} from "../src/engine.js";
import { agenda } from "../src/events.js";
import { planEvents } from "../src/calendar.js";
import { demo, local, iso } from "../src/model.js";
import { encode, preview } from "../src/backup.js";
import icons from "../src/catalog.json" with { type: "json" };

test("All 300 brand IDs map to unique glyphs in the four local font ranges", () => {
  const codes = Object.values(icons).map((row) => row[2].codePointAt(0));
  assert.deepEqual(
    codes.sort((a, b) => a - b),
    Array.from({ length: 300 }, (_, i) => 0xe000 + i),
  );
});
test("Calendar, due list, reminders and export agree on the unpaid February date", () => {
  for (const year of [2027, 2028]) {
    const day = local(year + "-01-31"),
      expected = year + "-02-" + (year === 2028 ? "29" : "28");
    const b = mark(
      {
        ...migrate(demo()[0]),
        demo: false,
        billingDay: 31,
        nextDate: iso(day),
        frequency: "Monthly",
      },
      day,
      defaults,
      day,
    );
    const first = between(b, day, local(year + "-04-01"))[0];
    assert.equal(iso(first.date), expected);
    assert.equal(iso(dueList([b], day)[0].date), expected);
    assert.equal(agenda([b], day)[0].key, expected);
    assert.equal(iso(planEvents(b, {}, day)[0].dates[0]), expected);
    assert.equal(atDay([b], local(expected))[0].id, b.id);
    assert.ok(atDay([b], day)[0].settled);
  }
});
test("Preferences and backup validation reject malformed data", () => {
  const raw = JSON.parse(encode(demo(), defaults));
  for (const patch of [
    { rates: { USD: 1 } },
    { manual: { USD: 2 } },
    { budgets: { CNY: -1 } },
    { base: "XYZ" },
  ]) {
    assert.throws(() =>
      preview(
        JSON.stringify({ ...raw, config: { ...defaults, ...patch } }),
        false,
        [],
      ),
    );
  }
  for (const patch of [
    { price: -1 },
    { name: " " },
    { billingDay: 32 },
    { color: "not a color" },
    { payments: [{}] },
    { manageUrl: "javascript:void(0)" },
  ]) {
    assert.throws(() =>
      preview(JSON.stringify([{ ...raw.bills[0], ...patch }]), false, []),
    );
  }
});
