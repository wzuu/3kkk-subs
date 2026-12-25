import { useEffect, useState } from "react";
import { currencies, defaults } from "./engine";
import { iso } from "./model";
import { preferences } from "./preferences";

export const fxKey = "3kkk.preferences";
export function useExchange() {
  const [config, apply] = useState<any>(() => {
    try {
      return (
        preferences.safeParse(JSON.parse(localStorage.getItem(fxKey) || "null"))
          .data ?? defaults
      );
    } catch {
      return defaults;
    }
  });
  const [status, statusTo] = useState("");
  function configure(v: any) {
    const next = preferences.parse(v);
    localStorage.setItem(fxKey, JSON.stringify(next));
    apply(next);
  }
  async function refresh() {
    statusTo("loading");
    try {
      const r = await fetch("https://api.frankfurter.dev/v1/latest?base=USD", {
        referrerPolicy: "no-referrer",
        credentials: "omit",
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (data.base !== "USD") throw Error();
      if (data.date < config.date) {
        localStorage.fxChecked = iso(new Date());
        statusTo("done");
        return;
      }
      let curr = config;
      try {
        curr = JSON.parse(localStorage.getItem(fxKey) || "null") || config;
      } catch {}
      configure({ ...curr, date: data.date, rates: { ...data.rates, USD: 1 } });
      localStorage.fxChecked = iso(new Date());
      statusTo("done");
    } catch {
      statusTo("failed");
    }
  }
  useEffect(() => {
    if (!config.auto) return;
    const check = () => {
      if (navigator.onLine && localStorage.fxChecked !== iso(new Date()))
        refresh();
    };
    check();
    const timer = setInterval(check, 3600000);
    window.addEventListener("online", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
    };
  }, [config.auto]);
  return { config, configure, status, refresh };
}
export function Currency({ value, set, t, compact }: any) {
  const names = new Intl.DisplayNames([t("en", "zh-CN")], { type: "currency" });
  return (
    <select
      aria-label={t("Currency", "货币")}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {currencies.map((c) => (
        <option key={c} value={c}>
          {compact ? c : c + " · " + names.of(c)}
        </option>
      ))}
    </select>
  );
}
