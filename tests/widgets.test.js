import { test } from "node:test";
import assert from "node:assert/strict";
import { env } from "./local.mjs";
import worker from "../cloudflare/index.js";
import { iso, demo } from "../src/model.js";
import { summary } from "../cloudflare/widgets.js";
const date = iso(new Date());
const row = {
  ...demo()[1],
  name: "One",
  demo: false,
  notes: "hidden",
  billingDay: new Date().getDate(),
  nextDate: date,
};
const params = new URLSearchParams({
  today: date,
  card: 1,
  month: date.slice(0, 7),
  badge: 1,
});
test("summary is scoped to requested fields and ignores samples", () => {
  const output = summary([row, ...demo()], {}, params);
  assert.equal(output.days[date], "due");
  assert.equal(output.badge, 1);
  assert.equal(output.count, 1);
  assert.equal(output.pending[0].name, "One");
  assert.equal(output.pending[0].price, undefined);
  assert.equal(output.bills, undefined);
  assert.equal(output.total, undefined);
  assert.ok(!JSON.stringify(output).includes("hidden"));
  const full = summary(
    [row],
    {},
    new URLSearchParams(params + "&amounts=1&search=1"),
  );
  assert.deepEqual(full.bills, [{ id: row.id, name: row.name }]);
  assert.equal(full.pending[0].price, row.price);
  assert.throws(() =>
    summary(
      [],
      {},
      new URLSearchParams(params.toString().replace("month=", "month=13")),
    ),
  );
});
test("only the desktop can request a ticket, only one read while the source session is valid", async () => {
  const db = env();
  let cookie = "";
  const post = (host, path, body, origin = "https://3kkk.cn", ticket = "") =>
    worker.fetch(
      new Request("https://" + host + "/api/" + path, {
        method: "POST",
        headers: {
          cookie,
          origin,
          Authorization: "Bearer " + ticket,
          "Content-Type": "application/json",
          "X-3KKK": "1",
        },
        body: JSON.stringify(body),
      }),
      db,
    );
  const site = "subs.3kkk.cn";
  const issue = (origin) => post(site, "widget-ticket", {}, origin);
  assert.equal((await (await issue()).json()).authenticated, false);
  const auth = await post(
    site,
    "register",
    { handle: "testuser", password: crypto.randomUUID() },
    "https://" + site,
  );
  cookie = auth.headers.get("set-cookie").split(";")[0];
  assert.equal((await issue("https://other.3kkk.cn")).status, 403);
  const res = await issue();
  assert.equal(
    res.headers.get("access-control-allow-origin"),
    "https://3kkk.cn",
  );
  assert.equal(res.headers.get("access-control-allow-credentials"), "true");
  const { ticket } = await res.json();
  const read = (t) =>
    post("widgets.internal", "widgets/summary?" + params, {}, undefined, t);
  assert.equal((await read(ticket)).status, 200);
  assert.equal((await read(ticket)).status, 401);
  const identity = await (await issue()).json();
  const info = await post("widgets.internal", "auth/session", {}, undefined, identity.ticket);
  assert.deepEqual(Object.keys((await info.json()).user).sort(), ["alias", "id"]);
  assert.equal((await read(identity.ticket)).status, 401);
  const expired = await (await issue()).json();
  db.DB.prepare("UPDATE challenges SET expires=0").bind().run();
  assert.equal((await read(expired.ticket)).status, 401);
  const revoked = await (await issue()).json();
  db.DB.prepare("DELETE FROM sessions").bind().run();
  assert.equal((await read(revoked.ticket)).status, 401);
});
