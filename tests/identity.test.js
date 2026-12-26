import { test } from "node:test";
import assert from "node:assert/strict";
import { env } from "./local.mjs";
import worker from "../cloudflare/index.js";
const id = "https://id.3kkk.cn",
  subs = "https://subs.3kkk.cn",
  desktop = "https://3kkk.cn";
function setup() {
  const settings = {
    ...env(),
    DEV: false,
    GITHUB_CLIENT_ID: "client",
    GITHUB_CLIENT_SECRET: "test",
    GOOGLE_CLIENT_ID: "google",
    GOOGLE_CLIENT_SECRET: "test",
  };
  return (path, origin = id, cookie = "", body) =>
    worker.fetch(
      new Request(id + path, {
        method: body ? "POST" : "GET",
        headers: {
          origin,
          cookie,
          "Content-Type": "application/json",
          "X-3KKK": "1",
        },
        body: body && JSON.stringify(body),
      }),
      settings,
    );
}
const cookie = (res) => res.headers.get("set-cookie").split(";")[0];
test("central sign in, scoped access, versioned desktop backup and revocation", async () => {
  const call = setup();
  const credentials = { handle: "demo-sso", password: crypto.randomUUID() };
  const result = await call("/api/register", subs, "", credentials);
  const { user } = await result.json();
  const c = cookie(result),
    uid = user.id;
  assert.match(c, /^__Host-3kkk=/);
  assert.doesNotMatch(result.headers.get("set-cookie"), /Domain=/i);
  assert.equal(result.headers.get("access-control-allow-origin"), subs);
  assert.equal((await call("/api/session", desktop, c)).status, 403);
  assert.equal(
    (await call("/api/profile", "https://evil.3kkk.cn", c)).status,
    403,
  );
  assert.equal(
    (await call("/api/logout", "https://evil.3kkk.cn", c, {})).status,
    403,
  );
  assert.deepEqual(await (await call("/api/profile", desktop, c)).json(), {
    user: { id: uid, alias: user.alias },
  });
  const data = { uid, version: 0, payload: '{"links":[]}' };
  assert.equal((await call("/api/desktop", subs, c, data)).status, 403);
  assert.equal((await call("/api/desktop", desktop, c, data)).status, 200);
  assert.equal((await call("/api/desktop", desktop, c, data)).status, 409);
  assert.equal(
    (await call("/api/desktop", desktop, c, { uid: "different" })).status,
    401,
  );
  const other = cookie(await call("/api/login", id, "", credentials));
  const live = { ...data, live: true, payload: '{"night":true}' };
  assert.equal((await call("/api/desktop", desktop, c, live)).status, 200);
  assert.equal((await call("/api/desktop", desktop, other, live)).status, 409);
  const latest = await (
    await call("/api/desktop", desktop, other, { uid, live: true })
  ).json();
  assert.deepEqual(latest, { version: 1, payload: live.payload });
  assert.equal(
    (
      await (
        await call("/api/desktop", desktop, other, {
          uid,
          live: true,
          version: 1,
        })
      ).json()
    ).payload,
    null,
  );

  assert.equal(
    (await (await call("/api/desktop", desktop, other, { uid })).json())
      .payload,
    data.payload,
  );
  assert.equal((await call("/api/logout-all", id, c, { uid })).status, 200);
  for (const token of [other, c])
    assert.equal(
      (await (await call("/api/session", subs, token)).json()).user,
      null,
    );
});
test("GitHub callback binds state, provider and PKCE, permits one fixed redirect", async (t) => {
  const call = setup();
  const r = await call("/oauth/github/start?app=subs");
  const p = new URL(r.headers.get("location")).searchParams;
  assert.equal(p.get("redirect_uri"), id + "/oauth/github/callback");
  assert.equal(p.get("scope"), "");
  const c = cookie(r),
    suffix = "/callback?code=demo&state=" + p.get("state");
  const mock = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.redirect, "manual");
    if (url === "https://github.com/login/oauth/access_token") {
      const verifier = opts.body.get("code_verifier");
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(verifier),
      );
      assert.equal(
        Buffer.from(digest).toString("base64url"),
        p.get("code_challenge"),
      );
      return Response.json({ access_token: "fake" });
    }
    assert.equal(url, "https://api.github.com/user");
    assert.equal(opts.headers.Authorization, "Bearer fake");
    return Response.json({ id: 120, login: "public-user" });
  });
  for (const [provider, token] of [
    ["google", c],
    ["github", ""],
  ]) {
    assert.equal(
      (await call("/oauth/" + provider + suffix, id, token)).headers.get(
        "location",
      ),
      "/?error=oauth&reason=" + (token ? "expired" : "cookie"),
    );
  }
  const success = await call("/oauth/github" + suffix, id, c);
  assert.equal(success.headers.get("location"), subs + "/");
  assert.equal(
    (await (await call("/api/session", subs, cookie(success))).json()).user
      .handle,
    "github:120",
  );
  assert.equal(
    (await call("/oauth/github" + suffix, id, c)).headers.get("location"),
    "/?error=oauth&reason=expired",
  );
  assert.equal(mock.mock.callCount(), 2);
});
test("Google requires signed ID tokens", async (t) => {
  const call = setup();
  const r = await call("/oauth/google/start?app=https://example.org");
  const p = new URL(r.headers.get("location")).searchParams;
  assert.equal(p.get("redirect_uri"), id + "/oauth/google/callback");
  assert.ok(p.get("nonce"));
  assert.equal(p.get("scope"), "openid email profile");
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ id_token: "invalid" }),
  );
  const res = await call(
    "/oauth/google/callback?code=test&state=" + p.get("state"),
    id,
    cookie(r),
  );
  assert.equal(res.headers.get("location"), "/?error=oauth&reason=identity");
  assert.equal(res.headers.get("set-cookie"), null);
});

test("Google verifies signed identity and rejects a mismatched nonce", async (t) => {
  const { generateKeyPair, exportJWK, SignJWT } = await import("jose");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  const call = setup();
  let nonce;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs")
      return Response.json({ keys: [{ ...key, kid: "local" }] });
    assert.equal(String(url), "https://oauth2.googleapis.com/token");
    const id_token = await new SignJWT({
      nonce,
      email_verified: true,
      name: "Example",
    })
      .setProtectedHeader({ alg: "RS256", kid: "local" })
      .setSubject("987")
      .setAudience("google")
      .setIssuer("https://accounts.google.com")
      .setExpirationTime("2m")
      .sign(privateKey);
    return Response.json({ id_token });
  });
  for (const valid of [false, true]) {
    const r = await call("/oauth/google/start?app=https://example.org");
    const p = new URL(r.headers.get("location")).searchParams;
    nonce = valid ? p.get("nonce") : "wrong";
    const res = await call(
      "/oauth/google/callback?code=test&state=" + p.get("state"),
      id,
      cookie(r),
    );
    assert.equal(
      res.headers.get("location"),
      valid ? desktop + "/" : "/?error=oauth&reason=identity",
    );
    if (valid)
      assert.equal(
        (await (await call("/api/session", subs, cookie(res))).json()).user
          .handle,
        "google:987",
      );
  }
});
test("sign-in and account pages are separate and redirect only to known sites", async () => {
  const call = setup();
  for (const path of [
    "/",
    "/login?app=https://evil.invalid",
    "/login?app=subs",
  ]) {
    const html = await (await call(path)).text();
    assert.match(html, /rel="icon"/);
    assert.doesNotMatch(html, /起始页|订阅|退出全部设备|evil.invalid/);
    assert.ok(
      html.includes(
        "const target='" + (path.endsWith("=subs") ? subs : desktop) + "/'",
      ),
    );
  }
  const page = await (await call("/account")).text();
  assert.match(page, /数据与隐私/);
  assert.doesNotMatch(page, /id="auth"/);
});
test("account exports omit secrets and are limited to the account center", async () => {
  const call = setup();
  const login = await call("/api/register", id, "", {
    handle: "test-export",
    password: crypto.randomUUID(),
  });
  const c = cookie(login),
    { user } = await login.json(),
    data = { uid: user.id };
  for (const origin of [subs, desktop])
    assert.notEqual((await call("/api/export", origin, c, data)).status, 200);
  const result = await (await call("/api/export", id, c, data)).json();
  assert.deepEqual(Object.keys(result.profile).sort(), [
    "alias",
    "created",
    "handle",
  ]);
  assert.deepEqual(result.bills, []);
});
test("Copy shares identity but can only access its own versioned library", async () => {
  const call = setup(),
    origin = "https://copy.3kkk.cn";
  const r = await call("/api/register", id, "", {
    handle: "copy-check",
    password: crypto.randomUUID(),
  });
  const c = cookie(r),
    uid = (await r.json()).user.id;
  const data = {
    uid,
    version: 0,
    payload: JSON.stringify({ items: [], groups: [] }),
  };
  assert.equal((await call("/api/profile", origin, c)).status, 200);
  for (const path of [
    "session",
    "desktop",
    "account",
    "export",
    "pull",
    "delete",
  ])
    assert.equal((await call("/api/" + path, origin, c, data)).status, 403);
  for (const site of [subs, desktop])
    assert.equal((await call("/api/copy", site, c, data)).status, 403);
  assert.equal(
    (await call("/api/copy", origin, c, { ...data, uid: "other" })).status,
    401,
  );
  assert.equal((await call("/api/copy", origin, c, data)).status, 200);
  assert.equal((await call("/api/copy", origin, c, data)).status, 409);
  assert.equal(
    (await (await call("/api/copy", origin, c, { uid })).json()).payload,
    data.payload,
  );
  assert.deepEqual(
    (await (await call("/api/export", id, c, { uid })).json()).copy,
    JSON.parse(data.payload),
  );
  assert.match(
    await (await call("/login?app=copy")).text(),
    /const target='https:\/\/copy\.3kkk\.cn\/'/,
  );
});
test("per-store erasure requires proof, preserves siblings and rejects stale uploads", async () => {
  const call = setup(),
    password = crypto.randomUUID();
  const r = await call("/api/register", id, "", {
    handle: "storage-test",
    password,
  });
  const c = cookie(r),
    uid = (await r.json()).user.id;
  const request = (path, data = {}, origin = id) =>
    call("/api/" + path, origin, c, { uid, ...data });
  const payload = JSON.stringify({ items: [], groups: ["三块"] });
  for (const live of [false, true])
    assert.equal(
      (await request("desktop", { version: 0, payload, live })).status,
      200,
    );
  assert.equal((await request("copy", { version: 0, payload })).status, 200);
  for (const revision of [0, 1])
    assert.equal((await request("save", { revision, bills: [] })).status, 200);
  const stats = async () => (await (await request("account")).json()).usage;
  const before = await stats();
  assert.equal(before.desktop.bytes, Buffer.byteLength(payload));
  assert.ok(before.subs.history > 0);
  const clear = { version: 1, key: "desktop", password };
  assert.equal((await request("clear-store", clear, subs)).status, 403);
  assert.equal(
    (await request("clear-store", { ...clear, password: crypto.randomUUID() }))
      .status,
    403,
  );
  assert.equal(
    (await request("clear-store", { ...clear, version: 2 })).status,
    409,
  );
  assert.deepEqual(await stats(), before);
  for (const key of ["desktop", "backup", "copy", "subs"]) {
    const state = await stats();
    const res = await request("clear-store", {
      key,
      password,
      version: state[key].version,
    });
    assert.equal(res.status, 200);
    const after = await stats();
    for (const k in state) if (k !== key) assert.deepEqual(after[k], state[k]);
    assert.equal(after[key].bytes, 0);
    assert.equal(after[key].version, state[key].version + 1);
  }
  assert.equal((await stats()).subs.history, 0);
  assert.equal((await request("copy", { version: 1, payload })).status, 409);
  assert.equal(
    (await request("desktop", { version: 1, payload, live: true })).status,
    409,
  );
  assert.equal((await request("save", { revision: 2, bills: [] })).status, 409);
});
test("asset app: fixed destinations, chunk integrity, scoped access and clear", async () => {
  const call = setup(),
    origin = "https://asset.3kkk.cn",
    password = crypto.randomUUID();
  const r = await call("/api/register", id, "", {
    handle: "assets-case",
    password,
  });
  const c = cookie(r),
    uid = (await r.json()).user.id;
  const send = (data, site = origin, path = "asset") =>
    call("/api/" + path, site, c, { uid, ...data });
  assert.match(
    await (await call("/login?app=asset")).text(),
    /const target='https:\/\/asset\.3kkk\.cn\/'/,
  );
  assert.equal((await call("/api/profile", origin, c)).status, 200);
  for (const site of [subs, desktop, "https://copy.3kkk.cn"])
    assert.equal((await send({}, site)).status, 403);
  for (const path of ["account", "export", "copy", "desktop", "delete"])
    assert.equal((await send({}, origin, path)).status, 403);
  assert.equal((await send({ uid: "other" })).status, 401);
  const book = {
    version: 1,
    assets: [
      { name: "📷".repeat(520000), until: "2032-01-01" },
      { deleted: true },
    ],
    categories: [],
    inbox: [],
  };
  const payload = JSON.stringify(book);
  assert.equal((await send({ version: 0, payload })).status, 200);
  assert.equal(
    (
      await send({
        version: 0,
        payload: JSON.stringify({ ...book, assets: [] }),
      })
    ).status,
    409,
  );
  assert.deepEqual(await (await send({ summary: true })).json(), {
    count: 1,
    dates: ["2032-01-01"],
  });
  assert.equal((await (await send({})).json()).payload, payload);
  assert.equal(
    (await (await send({}, id, "account")).json()).usage.asset.bytes,
    Buffer.byteLength(payload),
  );
  assert.deepEqual((await (await send({}, id, "export")).json()).asset, book);
  assert.equal(
    (await send({ key: "asset", version: 1, password }, id, "clear-store"))
      .status,
    200,
  );
  assert.deepEqual(await (await send({})).json(), {
    version: 2,
    payload: "null",
  });
  assert.equal((await send({ version: 1, payload })).status, 409);
});
