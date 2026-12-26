import { ask } from "./decision.js";
import { useEffect, useState, useRef } from "react";
import { storageKey } from "./model";
const active = "3kkk.active",
  cache = (id: string) => "3kkk.cloud." + id;
const read = (k: string) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "null");
  } catch {
    return null;
  }
};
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
const central = location.hostname === "subs.3kkk.cn";
let choosingMigration = false;
export async function reconcileSession() {
  if (!central || choosingMigration) return false;
  const { user } = await api("session");
  if (choosingMigration) return false;
  const before = read(active);
  if (user) {
    if (before?.sid !== user.sid || before.alias !== user.alias)
      write(active, user);
  } else if (before) localStorage.removeItem(active);
  if (before && before.id !== user?.id && !read(cache(before.id))?.dirty)
    localStorage.removeItem(cache(before.id));
  return before?.id !== user?.id;
}
export async function api(path: string, data?: any) {
  let r;
  try {
    r = await fetch((central ? "https://id.3kkk.cn" : "") + "/api/" + path, {
      method: data ? "POST" : "GET",
      credentials: "include",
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
  if (["login", "register", "recover"].includes(path)) choosingMigration = true;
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
  if (read(active)) {
    const bills = read(cache(profileKey()))?.bills;
    return Array.isArray(bills) ? bills : [];
  }
  const bills = read(storageKey);
  return Array.isArray(bills) ? bills : bills == null ? null : [];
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
        apply(Array.isArray(result.bills) ? result.bills : []);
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
    apply(Array.isArray(rows) ? rows : []);
    setConflict(null);
    setStatus("pending");
    setTimeout(sync, 0);
  }
  async function end(remove = false, password = "") {
    if (
      !remove &&
      read(key)?.dirty &&
      !(await ask(
        t(
          "Discard unsynced changes and sign out?",
          "本机还有未同步更改，确认舍弃并退出？",
        ),
      ))
    )
      return;
    await call(remove ? "delete" : "logout", { password });
    leave();
  }
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === active && read(active)?.id !== uid) location.replace("/");
      if (uid && e.key === key && e.newValue) {
        if (editing.current) {
          setStatus("waiting");
          return;
        }
        try {
          const bills = JSON.parse(e.newValue).bills;
          if (Array.isArray(bills)) apply(bills);
        } catch {}
      }
    }
    window.addEventListener("storage", changed);
    const tick = () => {
      if (document.hidden) return;
      if (!central) return void sync();
      reconcileSession()
        .then((changed) => {
          if (changed || read(active)?.id !== uid) location.reload();
          else if (uid) sync();
        })
        .catch(() => {
          if (uid) sync();
        });
    };
    if (uid) sync();
    const timer = uid || central ? setInterval(tick, 30000) : undefined;
    window.addEventListener("focus", tick);
    window.addEventListener("online", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", changed);
      window.removeEventListener("focus", tick);
      window.removeEventListener("online", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [uid]);
  const wasBusy = useRef(busy);
  useEffect(() => {
    const ended = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (ended && uid) sync();
  }, [busy, uid]);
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

export { active, cache, read, write, when, errors, explain, enter };
