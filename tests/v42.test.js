import { test } from "node:test";
import assert from "node:assert/strict";
import { seal, unseal, extractResponse } from "../src/provider.js";
import { followingCharge, display } from "../src/engine.js";
test("Currency display is shared across pages", () => {
  assert.equal(display(1234, "CNY"), "¥1,234.00");
  assert.equal(display(1234, "JPY"), "¥1,234");
  assert.equal(display(3, "HKD"), "HK$3.00");
});
test("last charge advances one cycle including leap and shorter months", () => {
  assert.equal(
    followingCharge({ frequency: "Monthly", billingDay: 31 }, "2027-01-31"),
    "2027-02-28",
  );
  assert.equal(
    followingCharge({ frequency: "Yearly", billingDay: 29 }, "2024-02-29"),
    "2025-02-28",
  );
  assert.equal(
    followingCharge({ frequency: "Custom", interval: 3 }, "2026-12-31"),
    "2027-01-03",
  );
});
test("AI config is encrypted with the local passphrase", async () => {
  const cfg = {
    key: "test-only-placeholder",
    url: "https://example.invalid/v1",
  };
  const blob = await seal(cfg, "local test passphrase");
  assert.ok(!blob.includes(cfg.key));
  await assert.rejects(unseal(blob, "incorrect"));
  assert.deepEqual(await unseal(blob, "local test passphrase"), cfg);
});
test("model fields are allowlisted and uncertain bills require review", () => {
  const row = {
    name: "Netflix",
    price: 120,
    currency: "CNY",
    frequency: "Yearly",
    nextDate: "2026-12-31",
    archived: true,
    notes: "not allowed",
    image: "data:x",
  };
  const [valid, missing, bad] = extractResponse(
    JSON.stringify({
      bills: [
        row,
        { ...row, price: null, currency: null },
        { ...row, nextDate: "2026-02-30" },
      ],
    }),
    () => ({}),
    "USD",
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.b.archived, undefined);
  assert.equal(valid.b.notes, "");
  assert.equal(valid.b.image, undefined);
  assert.ok(!missing.valid && !bad.valid);
});
test("receipt names keep the product and plan tier", () => {
  const rows = extractResponse(
    JSON.stringify(
      [
        "ChatGPT Plus Subscription",
        "Music Annual Subscription",
        "Subscription Manager",
      ].map((name) => ({ name })),
    ),
    () => ({}),
    "USD",
  );
  assert.deepEqual(
    rows.map((x) => x.b.name),
    ["ChatGPT Plus", "Music", "Subscription Manager"],
  );
});
