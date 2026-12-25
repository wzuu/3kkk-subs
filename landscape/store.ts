import { demo, storageKey } from "../src/model";
import { defaults, migrate } from "../src/engine";
import { preferences } from "../src/preferences";
import { api } from "../src/cloud";

const activeKey = "3kkk.active";
const cacheKey = (id: string) => "3kkk.cloud." + id;

function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export function loadBills() {
  const user = read(activeKey);
  if (user?.id) {
    const bills = read(cacheKey(user.id))?.bills;
    return (Array.isArray(bills) ? bills : [])
      .filter((b) => b && typeof b === "object")
      .map(migrate);
  }
  const bills = read(storageKey);
  if (Array.isArray(bills))
    return bills.filter((b) => b && typeof b === "object").map(migrate);
  return demo().map(migrate);
}

export function saveBills(bills: any[]) {
  const next = bills
    .filter((b) => b && typeof b === "object")
    .map(migrate);
  const user = read(activeKey);
  if (user?.id) {
    const key = cacheKey(user.id);
    const prev = read(key);
    if (!prev) throw Error("expired");
    if (new TextEncoder().encode(JSON.stringify(next)).length > 700000)
      throw Error("tooLarge");
    localStorage.setItem(
      key,
      JSON.stringify({ ...prev, bills: next, dirty: true }),
    );
    return next;
  }
  localStorage.setItem(storageKey, JSON.stringify(next));
  return next;
}

export function currentUser() {
  return read(activeKey);
}

export function guestBills() {
  const bills = read(storageKey);
  return Array.isArray(bills) ? bills : [];
}

export function cacheDirty() {
  const user = read(activeKey);
  return !!(user?.id && read(cacheKey(user.id))?.dirty);
}

export function writeSession(user: any, cache: any) {
  localStorage.setItem(activeKey, JSON.stringify(user));
  localStorage.setItem(cacheKey(user.id), JSON.stringify(cache));
}

export function clearSession() {
  const user = read(activeKey);
  if (user?.id) localStorage.removeItem(cacheKey(user.id));
  localStorage.removeItem(activeKey);
}

export function resolveConflict(keepLocal: boolean, conflict: any) {
  const user = read(activeKey);
  if (!user?.id) return [];
  const key = cacheKey(user.id);
  const bills = keepLocal ? read(key)?.bills : conflict.bills;
  localStorage.setItem(
    key,
    JSON.stringify({
      revision: conflict.revision,
      dirty: keepLocal,
      bills,
    }),
  );
  return (Array.isArray(bills) ? bills : [])
    .filter((b) => b && typeof b === "object")
    .map(migrate);
}

export async function syncCloud() {
  const user = read(activeKey);
  if (!user?.id) return { status: "guest" as const };
  if (!navigator.onLine) return { status: "offline" as const };
  const key = cacheKey(user.id);
  const initial = read(key) || { revision: -1, bills: [] };
  try {
    let result;
    if (initial.dirty) {
      try {
        result = await api("save", {
          uid: user.id,
          revision: initial.revision,
          bills: initial.bills,
        });
      } catch (e: any) {
        if (e.message !== "conflict") throw e;
        result = await api("pull", { uid: user.id });
        if (JSON.stringify(result.bills) !== JSON.stringify(initial.bills))
          return {
            status: "conflict" as const,
            bills: result.bills,
            revision: result.revision,
          };
      }
    } else result = await api("pull", { uid: user.id, revision: initial.revision });
    const current = read(key);
    if (initial.dirty) {
      if (!current || current.revision !== initial.revision)
        return { status: "pending" as const };
      const dirty =
        JSON.stringify(current.bills) !== JSON.stringify(initial.bills);
      localStorage.setItem(
        key,
        JSON.stringify({ ...current, revision: result.revision, dirty }),
      );
      return dirty
        ? { status: "pending" as const }
        : { status: "synced" as const, bills: current.bills };
    }
    if (result.bills) {
      if (current?.dirty) return { status: "pending" as const };
      localStorage.setItem(
        key,
        JSON.stringify({
          bills: result.bills,
          revision: result.revision,
          dirty: false,
        }),
      );
      return { status: "synced" as const, bills: result.bills };
    }
    return { status: "synced" as const };
  } catch (e: any) {
    return { status: "error" as const, message: e?.message || "server" };
  }
}

export async function syncBills() {
  const result = await syncCloud();
  return result.status === "synced" && Array.isArray(result.bills)
    ? result.bills
    : null;
}

export function loadConfig() {
  try {
    return (
      preferences.safeParse(
        JSON.parse(localStorage.getItem("3kkk.preferences") || "null"),
      ).data ?? defaults
    );
  } catch {
    return defaults;
  }
}

export function saveConfig(config: any) {
  const next = preferences.parse(config);
  localStorage.setItem("3kkk.preferences", JSON.stringify(next));
  return next;
}

export function loadPrefs() {
  try {
    const user = read(activeKey);
    const key = "3kkk.alerts." + (user?.id || "guest");
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

export function savePrefs(prefs: any) {
  const user = read(activeKey);
  const key = "3kkk.alerts." + (user?.id || "guest");
  localStorage.setItem(key, JSON.stringify(prefs));
}

export function isZh() {
  return (localStorage.lang ?? navigator.language).startsWith("zh");
}
