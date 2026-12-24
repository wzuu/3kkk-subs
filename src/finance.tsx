import React, { useEffect, useState } from "react";
import {
  currencies,
  display,
  rate,
  defaults,
  paidHistory,
  aggregate,
  between,
  plusDays,
  inMonth,
} from "./engine";
import { start, iso, local, today } from "./model";
import { saveFile, preview, preferences } from "./backup";
import {
  ChevronRight,
  History,
  ArrowDownUp,
  Database,
  ChartNoAxesColumn,
} from "lucide-react";

export const fxKey = "3kkk.preferences";
export function useExchange() {
  const [config, apply] = useState<any>(
    () =>
      preferences.safeParse(JSON.parse(localStorage.getItem(fxKey) || "null"))
        .data ?? defaults,
  );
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
      if (data.base !== "USD" || data.date < config.date) throw Error();
      const curr = JSON.parse(localStorage.getItem(fxKey) || "null") || config;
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
export function Tools({
  Logo,
  page,
  t,
  config,
  configure,
  status,
  refresh,
  bills,
  commit,
  open,
  zh,
  theme,
}: any) {
  const [unit, select] = useState(config.base === "USD" ? "CNY" : config.base);
  const [value, input] = useState("");
  const [draft, stage] = useState<any>(),
    [error, fail] = useState("");

  const [prompt, setPrompt] = useState<any>((window as any).installEvent);
  const [ready, setReady] = useState(false);
  const [update, newUpdate] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    navigator.serviceWorker?.ready.then((r) => {
      setReady(true);
      newUpdate(r.waiting);
      r.addEventListener("updatefound", () => {
        const worker = r.installing;
        worker?.addEventListener("statechange", () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          )
            newUpdate(worker);
        });
      });
    });
    const handle = (e: Event) => {
      e.preventDefault();
      setPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handle);
    return () => window.removeEventListener("beforeinstallprompt", handle);
  }, []);
  async function read(file?: File) {
    if (!file) return;
    stage(undefined);
    fail("");
    try {
      if (file.size > 10000000) throw Error();
      const csv = /\.csv$/i.test(file.name);
      const data = preview(await file.text(), csv, bills);
      stage({ ...data, csv });
    } catch {
      fail(
        t(
          "Invalid file. Use the exported JSON or CSV format.",
          "文件格式或内容无效，请使用本应用导出的 JSON 或 CSV 格式。",
        ),
      );
    }
  }
  const history = paidHistory(bills);
  return (
    <>
      {page === "rates" && (
        <div className="tool">
          <label>
            {t("Display currency", "显示货币")}
            <Currency
              value={config.base}
              set={(base: string) => configure({ ...config, base })}
              t={t}
            />
          </label>
          <small>
            Frankfurter · {config.date} · {t("Reference rates", "参考汇率")}
          </small>
          <label className="tick">
            <input
              type="checkbox"
              checked={config.auto}
              onChange={(e) => configure({ ...config, auto: e.target.checked })}
            />
            {t("Refresh daily when online", "联网时每日自动更新")}
          </label>
          <button
            className="minor"
            disabled={status === "loading"}
            onClick={refresh}
          >
            {t("Refresh rates", "立即更新汇率")}
          </button>
          <small role="status">
            {status === "loading"
              ? t("Updating…", "更新中…")
              : status === "failed"
                ? t(
                    "Offline or unavailable. Saved rates kept.",
                    "汇率服务暂不可用，已保留本地汇率。",
                  )
                : status === "done"
                  ? t("Rates updated", "汇率已更新")
                  : ""}
          </small>
          <label>
            {t("Manual rate · 1 USD equals", "手动设置 · 1 美元等于")}
            <div className="pair">
              <input
                type="number"
                min="0.000001"
                step="any"
                value={value}
                placeholder={String(rate(config, unit))}
                onChange={(e) => input(e.target.value)}
              />
              <select
                value={unit}
                onChange={(e) => {
                  select(e.target.value);
                  input("");
                }}
              >
                {currencies.slice(1).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          </label>
          <div className="row">
            <button
              className="minor"
              disabled={!(+value >= 0.000001 && +value <= 10000000)}
              onClick={() => {
                configure({
                  ...config,
                  manual: { ...config.manual, [unit]: +value },
                });
                input("");
              }}
            >
              {t("Apply", "应用")}
            </button>
            <button
              className="minor"
              disabled={!Object.keys(config.manual).length}
              onClick={() => configure({ ...config, manual: {} })}
            >
              {t("Reset manual rates", "清除手动汇率")}
            </button>
          </div>
          <small>
            {Object.entries(config.manual)
              .map(([k, v]) => k + " " + v)
              .join(" · ")}
          </small>
        </div>
      )}
      {page === "stats" && (
        <Stats {...{ bills, config, t, history, Logo, open }} />
      )}
      {page === "history" && (
        <div className="tool">
          <b>{t("All bills", "全部账单")}</b>
          {!bills.some((b: any) => !b.archived) && (
            <div className="blank">
              <small>{t("No saved bills", "还没有账单")}</small>
              <button className="minor" onClick={() => open()}>
                {t("Add bill", "添加账单")}
              </button>
            </div>
          )}
          {bills
            .filter((b: any) => !b.archived)
            .map((b: any) => (
              <button
                key={b.id}
                className="row record billRow"
                onClick={() => open(b)}
              >
                <Logo b={b} />
                <strong>{b.name}</strong>
                <small>
                  {b.paused
                    ? t("Paused", "已暂停")
                    : b.frequency === "Once" &&
                        (b.payments.length || b.nextDate < iso(today))
                      ? t("Ended", "已结束")
                      : display(b.price, b.currency)}
                </small>
              </button>
            ))}
        </div>
      )}
      {page === "payments" && (
        <div className="tool">
          {!history.length && (
            <small>{t("No payments yet.", "暂无付款。")}</small>
          )}
          {history.map((p: any) => (
            <div className="record" key={p.billId + p.due}>
              <div className="row">
                {p.name}
                <b>{display(p.price, p.currency)}</b>
              </div>
              <small>
                {t("Due ", "到期 ")}
                {p.due} ·{" "}
                {p.legacy
                  ? t("Migrated", "旧版迁入")
                  : t("Paid ", "已付 ") + p.paidAt}
              </small>
              {p.fx && (
                <small>
                  ≈ {display(aggregate([p], config), config.base)} ·{" "}
                  {t("Recorded rate", "付款时汇率")}
                </small>
              )}
              <button
                className="minor"
                onClick={() => {
                  if (
                    confirm(
                      t("Remove this payment record?", "撤销这笔付款记录？"),
                    )
                  )
                    commit(
                      bills.map((b: any) =>
                        b.id === p.billId
                          ? {
                              ...b,
                              payments: b.payments.filter(
                                (x: any) => x.due !== p.due,
                              ),
                            }
                          : b,
                      ),
                      t("Payment removed", "已撤销付款"),
                    );
                }}
              >
                {t("Undo payment", "撤销支付")}
              </button>
            </div>
          ))}
        </div>
      )}
      {page === "data" && (
        <div className="tool">
          <small>
            {t(
              "JSON includes payments and rates. CSV contains bill fields only. Keep exports private.",
              "JSON 包含账单、付款记录和汇率。CSV 仅含账单字段。请妥善保管文件。",
            )}
          </small>
          <div className="row">
            {[false, true].map((csv) => (
              <button
                className="minor"
                key={String(csv)}
                onClick={() => saveFile(bills, config, csv)}
              >
                {t("Export ", "导出 ")}
                {csv ? "CSV" : "JSON"}
              </button>
            ))}
          </div>
          <label>
            {t("Preview import", "预览导入")}
            <input
              type="file"
              accept=".json,.csv"
              onChange={(e) => read(e.target.files?.[0])}
            />
          </label>
          {error && <small role="alert">{error}</small>}
          {draft && (
            <div className="draft">
              <b>
                {draft.rows.length} {t("records", "条记录")} ·{" "}
                {draft.rows.length - draft.unique.length}{" "}
                {t("duplicates", "条重复")}
              </b>
              {draft.rows.slice(0, 4).map((b: any) => (
                <small key={b.id}>
                  {b.name} · {display(b.price, b.currency)}
                </small>
              ))}
              <button
                className="minor"
                disabled={!draft.unique.length}
                onClick={() =>
                  commit([...bills, ...draft.unique], t("Imported", "已导入"))
                }
              >
                {t("Merge new bills", "仅合并新账单")} ({draft.unique.length})
              </button>
              {!draft.csv && (
                <button
                  className="minor danger"
                  onClick={() => {
                    if (
                      confirm(
                        t(
                          "Replace all bills, history and rates?",
                          "替换所有账单、付款历史和汇率？",
                        ),
                      )
                    ) {
                      commit(draft.rows, t("Restored", "已恢复"), draft.config);
                    }
                  }}
                >
                  {t("Restore JSON backup", "替换为 JSON 备份")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {page === "about" && (
        <div className="install">
          <b>三块订阅</b> · subs.3kkk.cn{" "}
          <small>
            {ready
              ? t("Ready offline", "离线可用")
              : t("Offline cache not ready", "离线缓存未就绪")}
          </small>
          {update ? (
            <button
              className="minor"
              onClick={() => {
                navigator.serviceWorker.addEventListener(
                  "controllerchange",
                  () => location.reload(),
                  { once: true },
                );
                update.postMessage("activate");
              }}
            >
              {t("Update app", "更新应用")}
            </button>
          ) : prompt ? (
            <button
              className="minor"
              onClick={() => {
                prompt.prompt();
                setPrompt(null);
                (window as any).installEvent = null;
              }}
            >
              {t("Install app", "安装应用")}
            </button>
          ) : (
            <small>
              {t(
                "Use the browser menu or Share → Add to Home Screen.",
                "通过浏览器菜单或「分享 → 添加到主屏幕」安装。",
              )}
            </small>
          )}
        </div>
      )}
    </>
  );
}
function Stats({ bills, config, t, history, Logo, open }: any) {
  const [year, setYear] = useState(false);
  const [pick, select] = useState(0);
  const fmt = (n: number) => display(n, config.base);
  const sum = (rows: any[]) => aggregate(rows, config);
  const months = React.useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const from = start(today, i),
          end = start(today, i + 1);
        const paid =
          i === 0
            ? history.filter(
                (p: any) => local(p.paidAt) >= from && local(p.paidAt) < end,
              )
            : [];
        const pending = bills.flatMap((b: any) =>
          between(b, i ? from : today, end),
        );
        const entries = [...paid, ...pending];
        return { paid, pending, entries, total: sum(entries), date: from };
      }),
    [bills, config],
  );
  const shown = months.slice(0, year ? 12 : 6);
  const selected = shown[pick];
  const list = year ? months.flatMap((m) => m.entries) : selected.entries;
  const total = sum(list),
    paid = sum(year ? months[0].paid : selected.paid);
  const max = Math.max(...shown.map((m) => m.total), 1);
  const grouped = new Map<number, any[]>();
  for (const entry of list) {
    const id = entry.billId ?? entry.id;
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id)!.push(entry);
  }
  const items = bills
    .map((b: any) => ({ b, cost: sum(grouped.get(b.id) || []) }))
    .filter((x: any) => x.cost > 0)
    .sort((a: any, b: any) => b.cost - a.cost);
  const categories = ["Subscription", "Bill", "Utility"].map((k, i) => ({
    key: k,
    name: [
      t("Subscriptions", "订阅"),
      t("Bills", "账单"),
      t("Utilities", "公共事业"),
    ][i],
    amount: items.reduce(
      (v: number, item: any) => v + (item.b.category === k ? item.cost : 0),
      0,
    ),
  }));
  const avg = bills
    .filter(
      (b: any) =>
        b.category === "Subscription" &&
        !b.paused &&
        !b.archived &&
        b.frequency !== "Once",
    )
    .reduce(
      (n: number, b: any) =>
        n +
        sum([b]) *
          ((
            {
              Monthly: 1,
              Yearly: 1 / 12,
              Quarterly: 1 / 3,
              Semiannual: 1 / 6,
              Weekly: 52 / 12,
              Biweekly: 26 / 12,
              Custom: 365 / (b.interval || 1) / 12,
            } as any
          )[b.frequency] || 0),
      0,
    );
  const next30 = sum(
    bills.flatMap((b: any) => between(b, today, plusDays(today, 30))),
  );
  const next12 = sum(
    bills.flatMap((b: any) =>
      between(b, today, inMonth(start(today, 12), today.getDate())),
    ),
  );
  const name = (i: number) =>
    shown[i].date.toLocaleDateString(t("en-US", "zh-CN"), { month: "short" });
  const yearLabel = t("12 months incl. this month", "含本月的 12 个月");
  return (
    <>
      <section className="statHead">
        <div className="row">
          <span>{year ? yearLabel : name(pick) + t(" spending", "支出")}</span>
          <div className="plain">
            {[t("Month", "月度"), t("Year", "年度")].map((k, i) => (
              <button
                key={k}
                aria-pressed={year === !!i}
                onClick={() => {
                  setYear(!!i);
                  select(0);
                }}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        <strong>{fmt(total)}</strong>
        <small>
          {t("Paid", "已付")} {fmt(paid)}　{t("Upcoming", "待付")}{" "}
          {fmt(sum(year ? months.flatMap((m) => m.pending) : selected.pending))}
        </small>
      </section>
      <div className="paper forecast">
        <div className="row">
          <b>{t("Spending forecast", "支出趋势")}</b>
          <small aria-live="polite">
            {name(pick)} · {fmt(selected.total)}
          </small>
        </div>
        <div className="bars">
          {shown.map((m, i) => (
            <button
              key={i}
              aria-pressed={i === pick}
              aria-label={name(i) + " " + fmt(m.total)}
              onClick={() => select(i)}
            >
              <i style={{ height: Math.max(4, (100 * m.total) / max) }} />
              {year ? m.date.getMonth() + 1 : name(i)}
            </button>
          ))}
        </div>
      </div>
      <div className="paper breakdown">
        <b>{t("By category", "类别分布")}</b>
        <div className="split">
          {categories.map((c) => (
            <i key={c.key} style={{ flex: c.amount }} />
          ))}
        </div>
        {categories.map((c) => (
          <div key={c.key} className="row">
            <i />
            {c.name}
            <small>{total ? Math.round((c.amount * 100) / total) : 0}%</small>
            <b>{fmt(c.amount)}</b>
          </div>
        ))}
      </div>
      <section className="menuGroup">
        <h2>{t("Largest expenses", "支出排行")}</h2>
        <div className="menu">
          {!items.length && (
            <p className="noReminders">
              {t("No spending in this period.", "该时段暂无支出。")}
            </p>
          )}
          {items.slice(0, 5).map(({ b, cost }: any) => (
            <button
              className="billRow"
              key={b.id}
              onClick={() => (b.archived ? null : open(b))}
              disabled={b.archived}
            >
              <Logo b={b} />
              <strong>{b.name}</strong>
              <b>{fmt(cost)}</b>
            </button>
          ))}
        </div>
      </section>
      <section className="paper outlook">
        {[
          [t("Monthly cost · subscriptions", "订阅月均成本"), avg],
          [t("Due in 30 days", "未来 30 天待付"), next30],
          [t("Due in 12 months", "未来 12 个月待付"), next12],
        ].map(([k, v]: any) => (
          <div className="row" key={k}>
            {k}
            <b>{fmt(v)}</b>
          </div>
        ))}
      </section>
      <small className="caption">
        {t(
          "Includes recorded payments this month and upcoming charges. The calendar total covers unpaid subscriptions only.",
          "预测包含本月实际付款及未来待扣款。日历首页仅统计本月剩余未付订阅。",
        )}
      </small>
    </>
  );
}
