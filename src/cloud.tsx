import React, { useEffect, useState, useRef } from "react";
import { Cloud, Bell, ChevronRight, ShieldCheck } from "lucide-react";
import { storageKey, today, local, iso } from "./model";
import { preview } from "./backup";
import { between, plusDays } from "./engine";
import { reminders } from "./notify";
const active = "3kkk.active",
  cache = (id: string) => "3kkk.cloud." + id;
const read = (k: string) => JSON.parse(localStorage.getItem(k) || "null");
const write = (k: string, v: any) => localStorage.setItem(k, JSON.stringify(v));
const when = (n: number) => new Date(n * 1000).toLocaleString();
const errors: any = {
  invalid: [
    "Check your entries. Passwords need 12+ characters.",
    "请检查填写内容，密码至少 12 位。",
  ],
  credentials: [
    "Check your login, password or recovery code.",
    "账号、密码或恢复码不正确。",
  ],
  taken: ["Account unavailable. Try signing in.", "账号不可用，请尝试登录。"],
  slowDown: ["Too many requests. Try later.", "操作频繁，请稍后再试。"],
  offline: ["Unable to connect.", "暂时无法连接。"],
  server: ["Service unavailable. Please retry.", "服务暂不可用，请稍后再试。"],
  expired: ["Sign in again to sync.", "登录已失效，请重新登录。"],
  tooLarge: [
    "Export a backup and reduce images.",
    "超过云端容量，请导出备份并减少图片。",
  ],
  emailOff: [
    "Use a username. Email signup is unavailable.",
    "暂未开通邮箱注册，请使用用户名。",
  ],
  notify: [
    "Allow notifications. On iOS install the app first.",
    "请允许浏览器通知。iOS 请先添加到主屏幕。",
  ],
  reauth: ["Sign in again to delete.", "删除前请重新登录。"],
  storage: ["Storage full. Export a backup.", "本机空间不足，请导出备份。"],
};
const explain = (t: any, e: string) => t(...(errors[e] || errors.server));
export async function api(path: string, data?: any) {
  let r;
  try {
    r = await fetch("/api/" + path, {
      method: data ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-3KKK": "1" },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw Error("offline");
  }
  const json = await r.json().catch(() => ({ error: "server" }));
  if (!r.ok || json.error) throw Error(json.error || "server");
  return json;
}
function enter(user: any) {
  write(active, user);
  location.replace("/");
}
export function profileKey() {
  return read(active)?.id || "guest";
}
export function initialBills() {
  return read(active)
    ? read(cache(profileKey()))?.bills || []
    : read(storageKey);
}
export function useCloud(t: any, apply: any, busy: boolean) {
  const [user, setUser] = useState<any>(() => read(active)),
    uid = user?.id;
  const [status, setStatus] = useState(uid ? "checking" : "guest"),
    [conflict, setConflict] = useState<any>(),
    [last, setLast] = useState(0),
    [caps, cap] = useState<any>({});
  const pending = useRef(false),
    editing = useRef(busy);
  editing.current = busy;
  const call = (path: string, body: any = {}) => api(path, { ...body, uid });
  const key = cache(uid);
  function persist(bills: any[]) {
    if (!uid) {
      write(storageKey, bills);
      return;
    }
    if (uid !== read(active)?.id || !read(key)) throw Error("expired");
    if (new TextEncoder().encode(JSON.stringify(bills)).length > 700000)
      throw Error("tooLarge");
    write(key, { ...read(key), bills, dirty: true });
    setStatus("pending");
    setTimeout(sync, 20);
  }
  function leave() {
    localStorage.removeItem(key);
    localStorage.removeItem(active);
    location.replace("/");
  }
  async function sync() {
    if (!uid || pending.current || uid !== read(active)?.id) return;
    if (!navigator.onLine) {
      setStatus("offline");
      return;
    }
    pending.current = true;
    const initial = read(key) || { revision: -1, bills: [] };
    let retry = false;
    try {
      let result;
      if (initial.dirty) {
        try {
          result = await call("save", {
            revision: initial.revision,
            bills: initial.bills,
          });
        } catch (e: any) {
          if (e.message !== "conflict") throw e;
          result = await call("pull");
          if (JSON.stringify(result.bills) !== JSON.stringify(initial.bills)) {
            setConflict(result);
            setStatus("conflict");
            return;
          }
        }
      } else result = await call("pull", { revision: initial.revision });
      if (read(active)?.id !== uid) return;
      const current = read(key);
      if (initial.dirty) {
        if (!current || current.revision !== initial.revision) {
          retry = true;
          return;
        }
        retry = JSON.stringify(current.bills) !== JSON.stringify(initial.bills);
        write(key, { ...current, revision: result.revision, dirty: retry });
      } else if (result.bills) {
        if (
          editing.current ||
          current?.dirty ||
          (current && current.revision !== initial.revision)
        ) {
          setStatus("waiting");
          return;
        }
        write(key, {
          bills: result.bills,
          revision: result.revision,
          dirty: false,
        });
        apply(result.bills);
      }
      setConflict(null);
      setLast(Date.now());
      setStatus(retry ? "pending" : "synced");
    } catch (e: any) {
      setStatus(e.name === "QuotaExceededError" ? "storage" : e.message);
      if (
        e.message === "expired" &&
        !read(key)?.dirty &&
        read(active)?.id === uid
      )
        leave();
    } finally {
      pending.current = false;
      if (retry) setTimeout(sync, 100);
    }
  }
  function resolve(local: boolean) {
    if (!conflict || !uid) return;
    const rows = local ? read(key).bills : conflict.bills;
    write(key, { revision: conflict.revision, dirty: local, bills: rows });
    apply(rows);
    setConflict(null);
    setStatus("pending");
    setTimeout(sync, 0);
  }
  async function end(remove = false, password = "") {
    if (
      !remove &&
      read(key)?.dirty &&
      !confirm(
        t(
          "Discard unsynced changes and sign out?",
          "本机还有未同步更改，确认舍弃并退出？",
        ),
      )
    )
      return;
    await call(remove ? "delete" : "logout", { password });
    leave();
  }
  useEffect(() => {
    if (!uid && location.search.includes("signedIn=1"))
      api("session")
        .then((r) => {
          if (r.user) enter(r.user);
        })
        .catch(() => {});
    function changed(e: StorageEvent) {
      if (e.key === active && read(active)?.id !== uid) location.replace("/");
      if (uid && e.key === key && e.newValue)
        apply(JSON.parse(e.newValue).bills);
    }
    window.addEventListener("storage", changed);
    const tick = () => {
      if (uid && !document.hidden) sync();
    };
    if (uid) tick();
    const timer = uid ? setInterval(tick, 30000) : undefined;
    window.addEventListener("online", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", changed);
      window.removeEventListener("online", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [uid]);
  const messages: any = {
    synced:
      t("Synced", "已同步") +
      (last ? " · " + new Date(last).toLocaleTimeString() : ""),
    checking: t("Connecting…", "连接中…"),
    waiting: t("Updates waiting", "有待接收更新"),
    pending: t("Sync pending", "等待同步"),
    conflict: t("Review conflict", "请处理同步冲突"),
    offline: t("Offline · saved here", "离线 · 已保存至本机"),
  };
  return {
    uid,
    user,
    setUser,
    call,
    persist,
    sync,
    resolve,
    conflict,
    status,
    end,
    caps,
    cap,
    label: messages[status] || explain(t, status),
  };
}
function Recovery({ t, value }: any) {
  return (
    <div className="stacked warning">
      <b>{t("Save this recovery code now", "请立即保存恢复码")}</b>
      <code>{value}</code>
      <small>
        {t(
          "Shown once. Required to reset a forgotten password.",
          "仅显示一次。用户名账号忘记密码时需要此码，遗失后无法找回。",
        )}
      </small>
    </div>
  );
}
export function Account({ page, goTo, t, cloud, commit, bills }: any) {
  const { user, uid, call, status, caps, cap } = cloud;
  const [mode, choose] = useState("login"),
    [handle, setHandle] = useState(user?.handle || ""),
    [pass, setPass] = useState(""),
    [recovery, setRecovery] = useState(""),
    [code, setCode] = useState("");
  const [info, show] = useState<any>(),
    [alias, rename] = useState(user?.alias || ""),
    [msg, say] = useState(""),
    [loading, load] = useState(false),
    [created, ready] = useState<any>();
  async function run(fn: () => Promise<any>) {
    if (loading) return;
    say("");
    load(true);
    try {
      await fn();
    } catch (e: any) {
      say(explain(t, e.message));
    } finally {
      load(false);
    }
  }
  async function account() {
    const data = await call("account");
    show(data);
    rename(data.user.alias);
  }
  useEffect(() => {
    api("session")
      .then((res) => {
        cap(res.caps);
        if (uid && res.user?.id === uid) cloud.setUser(res.user);
      })
      .catch(() => {});
  }, []);
  const guest = read(storageKey) || [];
  const merge = (rows: any[]) => [
    ...rows,
    ...preview(JSON.stringify(guest), false, rows).unique,
  ];
  async function finish(migrate: boolean) {
    const id = created.user.id;
    let current = await api("pull", { uid: id });
    if (!read(cache(id))?.dirty) {
      if (migrate) {
        const next = merge(current.bills);
        const saved = await api("save", {
          uid: id,
          bills: next,
          revision: current.revision,
        });
        current = { ...saved, bills: next };
      }
      write(cache(id), {
        revision: current.revision,
        bills: current.bills,
        dirty: false,
      });
    }
    enter(created.user);
  }
  async function authenticate() {
    const r = await api(mode, { handle, password: pass, recovery, code });
    setPass("");
    setRecovery("");
    ready(r);
  }
  const isEmail = handle.includes("@"),
    google = user?.handle.startsWith("google:"),
    locked = uid && status === "expired",
    auth = !uid || locked;
  const [failed, retry] = useState(false);
  async function loadInfo() {
    retry(false);
    try {
      await account();
    } catch (err: any) {
      say(explain(t, err.message));
      retry(true);
    }
  }
  useEffect(() => {
    if (uid && !locked) loadInfo();
  }, [uid, locked]);
  return (
    <div className="tool account">
      <b>{user?.alias || t("Guest · local only", "游客 · 本地私密使用")}</b>
      {failed && (
        <button className="minor" onClick={loadInfo}>
          {t("Retry", "重试")}
        </button>
      )}
      {uid && !info && !failed && !locked && (
        <small role="status">{t("Loading devices…", "正在加载设备…")}</small>
      )}
      {auth && !created && guest.length > 0 && (
        <small>
          {t(
            "After signing in, choose whether to copy local bills to your account.",
            "登录后可选择是否将本机账单复制到账户。",
          )}{" "}
          ({guest.length})
        </small>
      )}
      {auth && created ? (
        <div className="stacked">
          <b>
            {t("Signed in", "已登录")} · {created.user.alias}
          </b>
          {created.recovery && <Recovery t={t} value={created.recovery} />}
          {guest.length > 0 && !read(cache(created.user.id))?.dirty && (
            <>
              <small>
                {t(
                  "Local bills stay here unless merged.",
                  "本机游客账单保留在此设备，仅在合并时上传。",
                )}
              </small>
              <button
                className="solid"
                disabled={loading}
                onClick={() => run(() => finish(true))}
              >
                {t("Merge local bills", "合并本机账单")} ({guest.length})
              </button>
            </>
          )}
          <button
            className="minor"
            disabled={loading}
            onClick={() => run(() => finish(false))}
          >
            {guest.length
              ? t("Continue without merging", "继续，不合并")
              : t("Continue", "继续")}
          </button>
        </div>
      ) : auth ? (
        <form
          className="auth"
          onSubmit={(e) => {
            e.preventDefault();
            run(authenticate);
          }}
        >
          <div className="plain">
            {["login", "register", "recover"].map((x, i) => (
              <button
                key={x}
                type="button"
                aria-pressed={mode === x}
                onClick={() => {
                  choose(x);
                  say("");
                  setPass("");
                  setRecovery("");
                }}
              >
                {
                  [
                    t("Sign in", "登录"),
                    t("Register", "注册"),
                    t("Recover", "找回密码"),
                  ][i]
                }
              </button>
            ))}
          </div>
          <label>
            {caps.mail
              ? t("Email or username", "邮箱或用户名")
              : t("Username", "用户名")}
            <input
              required
              autoComplete="username"
              maxLength={128}
              minLength={3}
              placeholder={t(
                "3–40 letters, digits or . _ -",
                "3–40 位英文、数字或 . _ -",
              )}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
            />
          </label>
          <label>
            {mode === "recover"
              ? t("New password", "新密码")
              : t("Password", "密码")}
            <input
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              placeholder={t("At least 12 characters", "至少 12 个字符")}
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
          </label>
          {mode === "recover" && (
            <label>
              {t("Recovery code", "恢复码")}
              <input
                required={!isEmail}
                value={recovery}
                onChange={(e) => setRecovery(e.target.value.trim())}
              />
            </label>
          )}
          {mode !== "login" && caps.mail && isEmail && !recovery && (
            <div className="pair">
              <input
                aria-label="Code"
                placeholder={t("Email code", "邮箱验证码")}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button
                className="minor"
                type="button"
                onClick={() =>
                  run(async () => {
                    await api("email-code", { handle });
                    say(t("Code sent", "已发送验证码"));
                  })
                }
              >
                {t("Send code", "发送验证码")}
              </button>
            </div>
          )}
          {mode === "register" && (
            <label className="tick">
              <input type="checkbox" required />
              {t(
                "I agree to the user agreement and privacy policy.",
                "同意用户协议和隐私政策。",
              )}
            </label>
          )}
          <button className="solid" disabled={loading}>
            {loading
              ? "…"
              : mode === "login"
                ? t("Sign in", "登录")
                : mode === "register"
                  ? t("Create account", "创建账号")
                  : t("Reset password", "重置密码")}
          </button>
          {caps.google && (
            <a className="minor" href="/api/google/start">
              {t("Continue with Google", "使用 Google 登录")}
            </a>
          )}
          <small>
            {t(
              "Cloud bills sync across devices. Sign out on shared devices.",
              "云端账单可多设备同步。使用公用设备后请退出。",
            )}
          </small>
          {locked && (
            <button
              type="button"
              className="minor"
              onClick={() => run(() => cloud.end())}
            >
              {t("Return to guest", "返回游客模式")}
            </button>
          )}
        </form>
      ) : (
        <>
          {page === "account" && (
            <>
              {" "}
              <div className="row">
                <small>{google ? "Google" : user.handle}</small>
                <button className="minor" onClick={cloud.sync}>
                  {t("Sync now", "立即同步")}
                </button>
              </div>
              {cloud.conflict && (
                <div className="stacked warning">
                  <b>
                    {t("Both devices made changes", "两台设备都修改了数据")}
                  </b>
                  <small>
                    {t(
                      "Choose which list to keep. Export before replacing.",
                      "请选择保留的版本，替换前建议导出备份。",
                    )}
                  </small>
                  <button className="minor" onClick={() => cloud.resolve(true)}>
                    {t("Keep this device", "保留本机")} ({bills.length})
                  </button>
                  <button
                    className="minor"
                    onClick={() => cloud.resolve(false)}
                  >
                    {t("Use cloud version", "使用云端")} (
                    {cloud.conflict.bills.length})
                  </button>
                </div>
              )}
              {guest.length > 0 && (
                <button
                  className="minor"
                  onClick={() =>
                    run(async () => {
                      const rows = merge(bills);
                      if (rows.length === bills.length)
                        say(t("No new bills", "没有新账单"));
                      else if (
                        confirm(
                          t("Upload local bills?", "将游客账单合并到云端？"),
                        )
                      )
                        commit(rows, t("Merged", "已合并"));
                    })
                  }
                >
                  {t("Merge guest bills", "合并游客账单")}
                </button>
              )}
              <label>
                {t("Display name", "昵称")}
                <div className="row">
                  <input
                    value={alias}
                    maxLength={48}
                    onChange={(e) => rename(e.target.value)}
                  />
                  <button
                    className="minor"
                    onClick={() =>
                      run(async () => {
                        await call("rename", { alias });
                        const next = { ...user, alias };
                        write(active, next);
                        cloud.setUser(next);
                      })
                    }
                  >
                    {t("Save", "保存")}
                  </button>
                </div>
              </label>
              <div className="accountLinks">
                {[
                  ["devices", t("Devices", "登录设备")],
                  ["versions", t("Version history", "历史版本")],
                  ["security", t("Account security", "账号安全")],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    data-page={key}
                    className="row"
                    onClick={() => goTo(key)}
                  >
                    {label}
                    <ChevronRight size={16} />
                  </button>
                ))}
              </div>
              <button className="minor" onClick={() => run(() => cloud.end())}>
                {t("Sign out", "退出登录")}
              </button>
            </>
          )}
          {page === "devices" && (
            <>
              {" "}
              {info?.devices.map((d: any) => (
                <div className="row record" key={d.id}>
                  <span>
                    {[
                      /iPhone|iPad|Android|Windows|Macintosh|Linux/.exec(
                        d.device,
                      )?.[0],
                      /Edg|Firefox|Chrome|Safari/.exec(d.device)?.[0],
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Browser"}
                    <small>{when(d.created)}</small>
                  </span>
                  {d.id === user.sid ? (
                    <small>{t("This device", "当前设备")}</small>
                  ) : (
                    <button
                      className="minor"
                      onClick={() =>
                        run(async () => {
                          await call("revoke", { id: d.id });
                          await account();
                        })
                      }
                    >
                      {t("Revoke", "下线")}
                    </button>
                  )}
                </div>
              ))}
            </>
          )}
          {page === "versions" && (
            <>
              {info && !info.backups.length && (
                <small>
                  {t("No previous versions yet.", "还没有可恢复的历史版本。")}
                </small>
              )}
              {info?.backups.map((v: any) => (
                <div className="row record" key={v.version}>
                  <small>
                    #{v.version} · {when(v.saved)}
                  </small>
                  <button
                    className="minor"
                    onClick={() =>
                      run(async () => {
                        const r = await call("snapshot", {
                          version: v.version,
                        });
                        if (
                          confirm(
                            t(
                              "Replace bills with saved version?",
                              "将当前账单替换为历史版本？",
                            ),
                          )
                        )
                          commit(r.bills, t("Restored", "已恢复"));
                      })
                    }
                  >
                    {t("Restore", "恢复")}
                  </button>
                </div>
              ))}
            </>
          )}
          {page === "security" && (
            <>
              {" "}
              <form className="auth" onSubmit={(e) => e.preventDefault()}>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder={
                    google ? "DELETE" : t("Current password", "当前密码")
                  }
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                />
                {!google && (
                  <>
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder={t("New password · 12+", "新密码 · 至少12位")}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <button
                      className="minor"
                      onClick={() =>
                        run(async () => {
                          const r = await call("password", {
                            password: pass,
                            newPassword: code,
                          });
                          setRecovery(r.recovery);
                          setPass("");
                          setCode("");
                          await account();
                        })
                      }
                    >
                      {t(
                        "Change password and recovery code",
                        "更新密码与恢复码",
                      )}
                    </button>
                  </>
                )}
                {recovery && <Recovery t={t} value={recovery} />}
                <button
                  className="minor danger"
                  onClick={() =>
                    run(async () => {
                      if (
                        confirm(
                          t(
                            "Permanently delete cloud bills, history and account?",
                            "永久删除云端账单、历史和账号？",
                          ),
                        )
                      )
                        await cloud.end(true, pass);
                    })
                  }
                >
                  {t("Delete account", "注销账号")}
                </button>
              </form>
            </>
          )}
        </>
      )}
      <div className="policyLinks">
        <a
          href="#/terms"
          onClick={(e) => {
            e.preventDefault();
            goTo("terms");
          }}
        >
          {t("User agreement", "用户协议")}
        </a>
        <a
          href="#/privacy"
          onClick={(e) => {
            e.preventDefault();
            goTo("privacy");
          }}
        >
          {t("Privacy policy", "隐私政策")}
        </a>
      </div>
      {msg && <small role="alert">{msg}</small>}
    </div>
  );
}
const reminderKey = () => "3kkk.alerts." + profileKey();
export function dueAlerts(bills: any[]) {
  return reminders(bills, today, read(reminderKey())?.offsets || [0]);
}
export function Alerts({
  page,
  goTo,
  cloud,
  t,
  zh,
  bills,
  reload,
  Logo,
  open,
}: any) {
  const { uid, user, call, caps } = cloud;
  const saved = read(reminderKey()) || {
    time: "09:00",
    offsets: [0],
    email: false,
  };
  const [time, clock] = useState(saved.time),
    [offsets, set] = useState<number[]>(saved.offsets),
    [push, enable] = useState(false),
    [email, mail] = useState(!!saved.email);
  const [msg, say] = useState(""),
    [working, busy] = useState(false);
  const rows = reminders(bills, today, offsets);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const supported =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  useEffect(() => {
    if (user?.prefs) enable(true);
  }, [user?.prefs]);
  async function save() {
    busy(true);
    try {
      let sub: PushSubscription | null = null;
      if (uid && push) {
        if (
          !supported ||
          (await Notification.requestPermission()) !== "granted"
        )
          throw Error("notify");
        const sw = await navigator.serviceWorker.getRegistration();
        if (!sw) throw Error("notify");
        sub =
          (await sw.pushManager.getSubscription()) ||
          (await sw.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: caps.vapid,
          }));
      }
      const [h, m] = time.split(":").map(Number);
      const prefs = { offsets, zone, minutes: h * 60 + m, zh, email };
      if (uid) {
        await call("notify", { prefs, push: sub });
        cloud.setUser({
          ...user,
          prefs: push || email ? JSON.stringify(prefs) : null,
        });
      }
      write(reminderKey(), { offsets, time, email });
      reload();
      say(t("Saved", "已保存"));
    } catch (e: any) {
      say(explain(t, errors[e.message] ? e.message : "notify"));
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    api("session")
      .then((res) => {
        cloud.cap(res.caps);
        if (uid && res.user?.id === uid) cloud.setUser(res.user);
      })
      .catch(() => {});
  }, []);
  if (page === "alerts") {
    const day7 = plusDays(today, 8),
      day30 = plusDays(today, 31);
    const upcoming = bills
      .flatMap((b: any) => between(b, plusDays(today, 1), day30))
      .sort((a: any, b: any) => +a.date - +b.date);
    const seen = new Set(rows.map((b: any) => b.id + ":" + b.date));
    const later = upcoming.filter(
      (b: any) => !seen.has(b.id + ":" + iso(b.date)),
    );
    const groups = [
      { label: t("Today", "今天"), items: rows },
      {
        label: t("Next 7 days", "未来 7 天"),
        items: later.filter((b: any) => b.date < day7),
      },
      {
        label: t("Days 8–30", "第 8 至 30 天"),
        items: later.filter((b: any) => b.date >= day7),
      },
    ];
    return (
      <>
        {groups.map(({ label, items }, i) =>
          i > 0 && !items.length ? null : (
            <section className="menuGroup" key={label}>
              <h2>
                {label}
                <span>{items.length}</span>
              </h2>
              <div className="menu alerts">
                {!items.length && (
                  <p className="noReminders">
                    {t("No reminders today.", "今天没有提醒。")}
                  </p>
                )}
                {items.map((b: any) => {
                  const date =
                    typeof b.date === "string" ? local(b.date) : b.date;
                  const due = date.toLocaleDateString(zh ? "zh-CN" : "en-US", {
                    month: "short",
                    day: "numeric",
                  });
                  return (
                    <button
                      className="alertItem"
                      key={b.id + iso(date)}
                      onClick={() =>
                        open(bills.find((v: any) => v.id === b.id))
                      }
                    >
                      <Logo b={b} />
                      <strong>
                        {b.name}
                        {b.isTrial && <em>{t("Trial", "试用")}</em>}
                      </strong>
                      <small>
                        {b.days === 0
                          ? t("Due today", "今天到期")
                          : i === 0
                            ? t("Due ", "到期 ") + due
                            : due}
                      </small>
                      <ChevronRight size={15} />
                    </button>
                  );
                })}
              </div>
            </section>
          ),
        )}
        {!uid && (
          <button className="loginLink" onClick={() => goTo("account")}>
            {t("Sign in for notifications", "登录开启后台通知")} ›
          </button>
        )}
      </>
    );
  }
  return (
    <>
      <div className="tool alerts">
        <b>{t("Notification settings", "提醒设置")}</b>
        <small>
          {t(
            "Extra reminders in addition to each bill’s own setting",
            "在每笔账单的提醒日期之外追加提醒",
          )}
        </small>
        <div className="plain">
          {[0, 1, 3, 7, 14].map((n) => (
            <button
              key={n}
              aria-pressed={offsets.includes(n)}
              onClick={() =>
                set(
                  offsets.includes(n)
                    ? offsets.filter((v) => v !== n)
                    : [...offsets, n],
                )
              }
            >
              {n ? n + t("d", "天") : t("Due", "当天")}
            </button>
          ))}
        </div>
        {uid ? (
          <>
            <label className="tick">
              <input
                type="checkbox"
                checked={push}
                onChange={(e) => enable(e.target.checked)}
              />
              {t("Browser notifications", "浏览器通知")}
            </label>
            {caps.mail && user.handle.includes("@") && (
              <label className="tick">
                <input
                  type="checkbox"
                  checked={email}
                  onChange={(e) => mail(e.target.checked)}
                />
                {t("Email reminders", "邮件提醒")}
              </label>
            )}
            <label>
              {zone}
              <input
                type="time"
                step={300}
                value={time}
                onChange={(e) => clock(e.target.value)}
              />
            </label>
            <small>
              {t(
                "One private summary daily while signed in. Delivery may take a few minutes. On iOS install from Safari first.",
                "保持登录时每日汇总推送，不显示金额。可能延迟几分钟，iOS 请先从 Safari 添加到主屏幕。",
              )}
            </small>
          </>
        ) : (
          <small>
            {t(
              "Guests see reminders here. Sign in for background notifications.",
              "游客可在应用中查看提醒，登录后可开启后台推送。",
            )}
          </small>
        )}
        <button className="minor" disabled={working || !time} onClick={save}>
          {working
            ? t("Saving…", "保存中…")
            : msg && msg !== t("Saved", "已保存")
              ? t("Retry", "重试")
              : t("Save reminders", "保存提醒")}
        </button>
        <small role="status">{msg}</small>
      </div>
      {!uid && (
        <button className="loginLink" onClick={() => goTo("account")}>
          {t("Sign in for notifications", "登录开启后台通知")} ›
        </button>
      )}
    </>
  );
}
export function Policy({ t, page, goTo }: any) {
  return (
    <article className="tool legal">
      <small>三块订阅 · 2026-12-24</small>
      {page === "privacy" ? (
        <>
          <b>{t("Your data", "个人数据")}</b>
          <p>
            {t(
              "Guest bills stay in this browser. Cloud sync uploads account bills, notes, images and payment history to Cloudflare D1 over HTTPS. Data is not end-to-end encrypted. Keep passwords and bank details out of notes.",
              "游客账单仅存本机浏览器。账号账单、备注、图标和付款记录通过 HTTPS 同步至 Cloudflare D1，未采用端到端加密。请勿填写密码或银行卡信息。",
            )}
          </p>
          <p>
            {t(
              "This device caches account bills for offline use. Sign out to remove the cache. Sessions expire after 30 days. Devices, recovery credentials and up to 8 prior versions are used for account security and restoration. Export under Import & export. Deleting an account removes its active server records. Provider backups and offline devices can retain copies temporarily.",
              "账户账单在本机缓存以供离线使用，退出后清除该缓存。登录有效期 30 天，设备信息、恢复凭据和最近 8 个版本用于安全与恢复。可在导入与导出中下载账单。注销会删除服务器上的账户及关联数据，平台备份和离线设备可能暂时保留副本。",
            )}
          </p>
          <p>
            {t(
              "Cloudflare processes network and device data for delivery and abuse controls. Optional rates use Frankfurter. Dictation uses browser services. Push services receive encrypted reminders with no bill names. Disable reminders in settings.",
              "Cloudflare 处理网络与设备信息以提供服务和防滥用。汇率更新使用 Frankfurter，听写依赖浏览器服务。浏览器推送服务接收加密的提醒，不含账单名称，可在设置中关闭。",
            )}
          </p>
          <p>
            {t(
              "Feedback and optional reply addresses are kept separately for 90 days. Quote the feedback reference when requesting removal.",
              "反馈与联系邮箱独立存储，保留 90 天。如需删除，请在联系反馈中附上反馈编号。",
            )}
          </p>
        </>
      ) : (
        <>
          <b>{t("Terms of use", "服务条款")}</b>
          <p>
            {t(
              "For your own records only. You must have permission to store the data and must not abuse the service. Estimates and reminders may be delayed or inaccurate. Confirm payments and cancellations with the provider. Back up regularly.",
              "仅供个人记账，请确保有权存储所填信息，不得滥用服务。预估与提醒可能有误或延迟，请向服务商确认实际扣款与取消结果，定期备份。",
            )}
          </p>
          <p>
            {t(
              "Keep your recovery code safe. You can export your data or close your account at any time. We do not initiate payments or cancel subscriptions for you.",
              "请妥善保管恢复码，可随时导出数据并注销账号。本应用不会代你扣款或取消订阅。",
            )}
          </p>
        </>
      )}
      <a
        href="#/feedback"
        onClick={(e) => {
          e.preventDefault();
          goTo("feedback");
        }}
      >
        {t("Contact us", "联系反馈")} ›
      </a>
    </article>
  );
}
