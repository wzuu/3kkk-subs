import { BillRow } from "./ui";
import { ask } from "./decision.js";
import { GlassTabs } from "./components/liquid-glass/glass-tabs";
import React, { useEffect, useState } from "react";
import {
  currencies,
  nextFrom,
  display,
  rate,
  paidHistory,
  aggregate,
  between,
  unpaidFrom,
} from "./engine";
import { start, iso, local, today } from "./model";
import { saveFile, preview } from "./backup";

import { Currency } from "./exchange";
export function Tools({
  page,
  t,
  config,
  configure,
  status,
  refresh,
  bills,
  commit,
  open,
}: any) {
  const next = (b: any) => iso(nextFrom(b) ?? local(b.nextDate));
  const [search, query] = useState(""),
    [filter, scope] = useState(""),
    [order, sort] = useState("date");
  const [canceledOnly, filterCanceled] = useState(false);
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
          <label>
            {t("Default currency for new bills", "新增账单默认货币")}
            <Currency
              value={config.newCurrency || config.base}
              set={(newCurrency: string) =>
                configure({ ...config, newCurrency })
              }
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
        <Stats {...{ bills, config, configure, t, history, open }} />
      )}
      {page === "history" && (
        <div className="tool">
          <div className="plain">
            {[t("All bills", "全部账单"), t("Canceled", "已取消")].map(
              (label, i) => (
                <button
                  key={i}
                  aria-pressed={canceledOnly === !!i}
                  onClick={() => filterCanceled(!!i)}
                >
                  {label}
                </button>
              ),
            )}
          </div>
          <input
            type="search"
            aria-label={t("Search bills", "搜索账单")}
            placeholder={t(
              "Search name, channel or tag",
              "搜索名称、渠道或用途",
            )}
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          <div className="pair">
            <select
              aria-label={t("Filter", "筛选")}
              value={filter}
              onChange={(e) => scope(e.target.value)}
            >
              {["", "auto", "manual", "end", "paused", "trial"].map((v, i) => (
                <option key={v} value={v}>
                  {t(
                    [
                      "All",
                      "Automatic",
                      "Manual",
                      "Ending",
                      "Paused",
                      "Trials",
                    ][i],
                    [
                      "全部类型",
                      "自动续费",
                      "手动续费",
                      "到期结束",
                      "暂停",
                      "试用",
                    ][i],
                  )}
                </option>
              ))}
            </select>
            <select
              aria-label={t("Sort", "排序")}
              value={order}
              onChange={(e) => sort(e.target.value)}
            >
              <option value="date">{t("Date", "按日期")}</option>
              <option value="price">{t("Price", "按金额")}</option>
              <option value="name">{t("Name", "按名称")}</option>
            </select>
          </div>
          {canceledOnly &&
            !bills.some((b: any) => b.canceled && !b.archived) && (
              <small>
                {t("No canceled subscriptions.", "暂无已取消的订阅。")}
              </small>
            )}
          {!canceledOnly && !bills.some((b: any) => !b.archived) && (
            <div className="blank">
              <small>{t("No saved bills", "还没有账单")}</small>
              <button className="minor" onClick={() => open()}>
                {t("Add bill", "添加账单")}
              </button>
            </div>
          )}
          {bills
            .filter((b: any) => !b.archived && (!canceledOnly || b.canceled))
            .filter(
              (b: any) =>
                [b.name, b.purpose, b.channel]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.trim().toLowerCase()) &&
                (!filter ||
                  (filter === "paused"
                    ? b.paused
                    : filter === "trial"
                      ? b.isTrial
                      : (b.renewal || "auto") === filter)),
            )
            .sort((a: any, b: any) =>
              order === "price"
                ? aggregate([b], config) - aggregate([a], config)
                : order === "name"
                  ? a.name.localeCompare(b.name)
                  : next(a).localeCompare(next(b)),
            )
            .map((b: any) => (
              <BillRow
                key={b.id}
                className="row record billRow"
                onClick={() => open(b)}
                b={b}
                amount={
                  <small>
                    {b.canceled
                      ? t("Canceled", "已取消")
                      : b.renewal === "end"
                        ? b.nextDate < iso(today)
                          ? t("Expired", "已到期")
                          : t("Ends ", "到期 ") + b.nextDate
                        : b.paused
                          ? t("Paused", "已暂停")
                          : b.frequency === "Once" &&
                              (b.payments.length || b.nextDate < iso(today))
                            ? t("Ended", "已结束")
                            : display(b.price, b.currency)}
                  </small>
                }
              />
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
                onClick={async () => {
                  if (
                    await ask(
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
                  onClick={async () => {
                    if (
                      await ask(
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
function Stats({ bills, config, configure, t, history, open }: any) {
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
          between(b, i ? from : unpaidFrom(b, today), end),
        );
        const entries = [...paid, ...pending];
        return { paid, pending, entries, total: sum(entries), date: from };
      }),
    [bills, config, history],
  );
  const shown = months.slice(0, year ? 12 : 6);
  const selected = shown[pick];
  const period = year
    ? {
        date: months[0].date,
        paid: months.flatMap((m) => m.paid),
        pending: months.flatMap((m) => m.pending),
        entries: months.flatMap((m) => m.entries),
        total: sum(months.flatMap((m) => m.entries)),
      }
    : selected;
  const { entries: list, total } = period;
  const paid = sum(period.paid);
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
        b.renewal !== "end" &&
        b.renewal !== "manual" &&
        !b.canceled &&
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
  const name = (i: number) =>
    shown[i].date.toLocaleDateString(t("en-US", "zh-CN"), { month: "short" });
  const yearLabel = t("12 months incl. this month", "含本月的 12 个月");
  return (
    <>
      <div className="splitPane">
        <section className="statHead">
          <div className="row">
            <span>
              {year ? yearLabel : name(pick) + t(" spending", "支出")}
            </span>
            <GlassTabs
              className="periodGlass"
              surface="liquid"
              size="sm"
              aria-label={t("Period", "周期")}
              value={year ? "y" : "m"}
              options={[
                { value: "m", label: t("Month", "月度") },
                { value: "y", label: t("Year", "年度") },
              ]}
              onValueChange={(v) => {
                setYear(v === "y");
                select(0);
              }}
            />
          </div>
          <strong>{fmt(total)}</strong>
          <small>
            {t("Paid", "已付")} {fmt(paid)}　{t("Upcoming", "待付")}{" "}
            {fmt(sum(period.pending))}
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
      </div>
      <div className="splitPane">
        <Insights
          year={year}
          month={period}
          {...{ bills, history, config, configure, fmt, sum, t, open }}
        />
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
              <BillRow
                className="billRow"
                key={b.id}
                onClick={() => (b.archived ? null : open(b))}
                disabled={b.archived}
                b={b}
                amount={fmt(cost)}
              />
            ))}
          </div>
        </section>
        <section className="paper outlook">
          {[
            year
              ? [t("Annual cost · subscriptions", "订阅年均成本"), avg * 12]
              : [t("Monthly cost · subscriptions", "订阅月均成本"), avg],
            [
              year
                ? t("Due · 12 months", "年度待付")
                : name(pick) + t(" due", "待付"),
              sum(period.pending),
            ],
          ].map(([k, v]: any) => (
            <div className="row" key={k}>
              {k}
              <b>{fmt(v)}</b>
            </div>
          ))}
        </section>
        <small className="caption">
          {t(
            "Includes payments and upcoming charges for the selected period. Forecasts cover all categories. The calendar excludes optional manual renewals.",
            "预测包含所选时段实际付款及未来待扣款。待付预测包含全部类别，日历首页金额不含手动续费预估。",
          )}
        </small>
      </div>
    </>
  );
}

function Insights({
  bills,
  history,
  config,
  configure,
  month,
  year,
  fmt,
  sum,
  t,
  open,
}: any) {
  const [editBudget, show] = useState(false),
    [field, group] = useState("purpose");
  const limit = config.budgets?.[config.base] || 0;
  const budget = limit * (year ? 12 : 1);
  const end = start(month.date, year ? 12 : 1);
  const current = +month.date === +start(today, 0);
  const inPeriod = (date?: string) =>
    date && date >= iso(month.date) && date < iso(end);

  const [value, set] = useState(String(limit || ""));
  const active = bills.filter(
    (b: any) => !b.archived && !b.canceled && !b.paused && b.renewal !== "end",
  );
  const manual = sum(month.pending.filter((b: any) => b.renewal === "manual"));
  const groups = new Map<string, number>();
  for (const row of month.entries) {
    const name = row[field] || t("Unassigned", "未分类");
    groups.set(name, (groups.get(name) || 0) + sum([row]));
  }
  const names = new Map<string, any[]>();
  for (const b of active.filter(
    (b: any) => b.category === "Subscription" && b.frequency !== "Once",
  )) {
    const key = b.name.toLowerCase().replace(/[\s.\-_]/g, "");
    names.set(key, [...(names.get(key) || []), b]);
  }
  const duplicates = [...names.values()].filter((v) => v.length > 1);
  const previous = iso(start(month.date, year ? -12 : -1));
  const prev = history.filter(
    (p: any) => p.paidAt >= previous && p.paidAt < iso(month.date),
  );
  const spent = sum(month.paid);
  const stopped = bills.filter(
    (b: any) => inPeriod(b.stopped) && !b.archived && b.frequency !== "Once",
  );
  const avoided = sum(
    stopped.flatMap((b: any) =>
      between(
        { ...b, paused: false, canceled: false, renewal: "auto" },
        current ? today : month.date,
        end,
      ),
    ),
  );
  const delta = spent - sum(prev);
  return (
    <section className="paper stacked insights">
      <div className="row">
        <b>
          {year
            ? t("Annual budget · monthly × 12", "年度预算 · 月限额 × 12")
            : current
              ? t("This month’s budget", "本月预算")
              : month.date.toLocaleDateString(t("en-US", "zh-CN"), {
                  month: "short",
                }) + t(" budget", "预算")}
        </b>
        <button className="minor" onClick={() => show(!editBudget)}>
          {budget ? fmt(budget) : t("Set budget", "设置预算")}
        </button>
      </div>
      {editBudget && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const budgets = { ...config.budgets };
            if (Number(value) > 0) budgets[config.base] = Number(value);
            else delete budgets[config.base];
            configure({ ...config, budgets });
            show(false);
          }}
        >
          <label>
            {t("Monthly limit · 0 disables", "每月限额 · 0 关闭")} (
            {config.base})
            <input
              required
              type="number"
              step=".01"
              max="1000000000000"
              min="0"
              value={value}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button className="solid">{t("Save budget", "保存预算")}</button>
        </form>
      )}
      {!!budget && (
        <>
          <progress max={budget} value={Math.min(budget, month.total)} />
          <strong className={budget < month.total ? "overdue" : ""}>
            {budget < month.total
              ? t("Projected overrun ", "预计超支 ")
              : t("Remaining ", "预计剩余 ")}
            {fmt(Math.abs(month.total - budget))}
          </strong>
        </>
      )}
      {[
        [t("Paid", "已付"), spent],
        [
          t("Auto & scheduled payments", "自动扣费与一次性待付"),
          month.total - spent - manual,
        ],
        [t("Manual renewal estimate", "手动续费预估"), manual],
      ].map(([key, v]) => (
        <div className="row" key={key}>
          {key}
          <b>{fmt(Math.max(0, v))}</b>
        </div>
      ))}
      <small>
        {t("Includes manual renewals. ", "含手动续费预估。")}
        {!current
          ? null
          : prev.length
            ? (year
                ? t("Paid vs previous 12 months ", "已付与前 12 个月相比 ")
                : t("Paid vs last full month ", "已付与上月全月相比 ")) +
              (delta > 0 ? "+" : "") +
              fmt(delta)
            : year
              ? t(
                  "No payments in previous 12 months.",
                  "前 12 个月暂无付款记录。",
                )
              : t("No recorded payments last month.", "上月暂无付款记录。")}
      </small>
      <div className="plain">
        {[t("Purpose", "用途分类"), t("Payment channel", "付款方式")].map(
          (label, i) => (
            <button
              aria-pressed={field === ["purpose", "channel"][i]}
              key={i}
              onClick={() => group(["purpose", "channel"][i])}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {[...groups]
        .sort((a, b) => b[1] - a[1])
        .map(([name, v]) => (
          <div key={name} className="row">
            <span>{name}</span>
            <b>{fmt(v)}</b>
          </div>
        ))}
      <small>
        {t("Added in period ", "期间新增 ")}
        {bills.filter((b: any) => inPeriod(b.created)).length} ·{" "}
        {t("Renewal stopped ", "停止续费 ")}
        {stopped.length}
      </small>
      {!!stopped.length && (
        <small>
          {t("Estimated savings this period ", "期间预计节省 ")}
          {fmt(avoided)}
        </small>
      )}
      {!!duplicates.length && (
        <>
          <b>{t("Possible duplicate subscriptions", "可能重复的订阅")}</b>
          {duplicates.map((list) => (
            <div key={list[0].id}>
              {list.map((b) => (
                <button
                  className="row billRow"
                  key={b.id}
                  onClick={() => open(b)}
                >
                  {b.name} · {b.nextDate}
                  <b>{display(b.price, b.currency)}</b>
                </button>
              ))}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
