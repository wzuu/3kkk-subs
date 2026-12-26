import { destination } from "./destinations.js";
import { createRemoteJWKSet, jwtVerify } from "jose";
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
export async function oauth({
  env,
  url,
  req,
  one,
  q,
  issue,
  token,
  hash,
  check,
  time,
  headers,
  provider,
  step,
  stage,
  remember,
}) {
  const google = provider === "google";
  const client_id = env[provider.toUpperCase() + "_CLIENT_ID"].trim();
  const redirect_uri = "https://id.3kkk.cn/oauth/" + provider + "/callback";
  const stateKey = (s) => hash("oauth:" + provider + ":" + s);
  if (step === "start") {
    const state = token(),
      nonce = token(),
      verifier = token();
    const challenge = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(verifier),
    );
    const code_challenge = btoa(
      String.fromCharCode(...new Uint8Array(challenge)),
    )
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
    const app = url.searchParams.get("app");
    await q(
      "INSERT INTO challenges VALUES(?,?,?)",
      await stateKey(state),
      JSON.stringify({ nonce, verifier, app }),
      time + 600,
    ).run();
    const params = new URLSearchParams({
      state,
      client_id,
      redirect_uri,
      response_type: "code",
      code_challenge,
      code_challenge_method: "S256",
      ...(google
        ? { nonce, scope: "openid email profile", prompt: "select_account" }
        : { scope: "" }),
    });
    const endpoint = google
      ? "https://accounts.google.com/o/oauth2/v2/auth"
      : "https://github.com/login/oauth/authorize";
    return new Response(null, {
      status: 302,
      headers: {
        ...headers,
        location: endpoint + "?" + params,
        "Set-Cookie":
          "__Host-oauth-" +
          state.slice(0, 16) +
          "=" +
          state +
          "; HttpOnly; Path=/; SameSite=Lax; Secure; Max-Age=600",
      },
    });
  }
  const state = url.searchParams.get("state"),
    code = url.searchParams.get("code");
  if (url.searchParams.has("error")) {
    stage(
      url.searchParams.get("error") === "access_denied"
        ? "cancelled"
        : "provider",
    );
    check(false);
  }
  stage("state");
  check(state && /^[a-f0-9]{64}$/.test(state) && code);
  stage("cookie");
  const cookies = (req.headers.get("Cookie") || "").split(/;\s*/);
  check(
    cookies.includes("__Host-oauth-" + state.slice(0, 16) + "=" + state) ||
      cookies.includes("__Host-oauth=" + state),
  );
  stage("database");
  const stored = await one(
    "DELETE FROM challenges WHERE k=? AND expires>? RETURNING digest",
    await stateKey(state),
    time,
  );
  stage("expired");
  check(stored);
  const { nonce, verifier, subs, app } = JSON.parse(stored.digest);
  remember(app);
  stage("exchange");
  const res = await fetch(
    google
      ? "https://oauth2.googleapis.com/token"
      : "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      redirect: "manual",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "3kkk-identity",
      },
      body: new URLSearchParams({
        client_id,
        client_secret: env[provider.toUpperCase() + "_CLIENT_SECRET"].trim(),
        redirect_uri,
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
      }),
    },
  );
  const result = await res.json();
  if (result.error) {
    const known = {
      invalid_client: "client",
      incorrect_client_credentials: "client",
      bad_verification_code: "code",
      invalid_grant: "grant",
      redirect_uri_mismatch: "redirect",
      invalid_request: "request",
    };
    if (Object.hasOwn(known, result.error)) stage(known[result.error]);
    check(false);
  }
  check(res.ok);
  stage("identity");
  let id, name, picture;
  if (google) {
    const { payload } = await jwtVerify(result.id_token, keys, {
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      audience: client_id,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    });
    check(
      payload.nonce === nonce && payload.sub && payload.email_verified === true,
    );
    id = "google:" + payload.sub;
    picture = payload.picture;
    name = payload.name || "Google";
  } else {
    check(result.access_token);
    const info = await fetch("https://api.github.com/user", {
      redirect: "manual",
      headers: {
        Authorization: "Bearer " + result.access_token,
        "User-Agent": "3kkk-identity",
        Accept: "application/vnd.github+json",
      },
    });
    check(info.ok);
    const profile = await info.json();
    check(Number.isSafeInteger(profile.id) && profile.id > 0);
    id = "github:" + profile.id;
    picture = profile.avatar_url;
    name = profile.name || profile.login || "GitHub";
  }
  stage("account");
  await q(
    "INSERT OR IGNORE INTO users(id,handle,alias,password,recovery,created,changed) VALUES(?,?,?,?,?,?,?)",
    crypto.randomUUID(),
    id,
    String(name).slice(0, 48),
    token(),
    token(),
    time,
    time,
  ).run();
  const uid = (await one("SELECT id FROM users WHERE handle=?", id)).id;
  if (
    typeof picture === "string" &&
    picture.length <= 2048 &&
    URL.canParse(picture)
  ) {
    const src = new URL(picture);
    const valid = google
      ? /^lh[0-9]+\.googleusercontent\.com$/.test(src.hostname)
      : src.hostname === "avatars.githubusercontent.com";
    if (
      valid &&
      src.protocol === "https:" &&
      !src.username &&
      !src.password &&
      !src.port
    )
      await q(
        "INSERT OR REPLACE INTO account_avatars(uid,url) VALUES(?,?)",
        uid,
        src.href,
      ).run();
  }
  stage("session");
  return issue(uid, null, destination(subs ? "subs" : app));
}
