import React from "react";
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Database,
  ExternalLink,
  Flame,
  History,
  Plus,
  Receipt,
  Settings,
  Undo2,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { iso, local, start, today } from "../src/model";
import { agenda, eventName, standard } from "../src/events";
import {
  aggregate,
  atDay,
  between,
  converted,
  currencies,
  display,
  dueList,
  mark,
  migrate,
  nextFrom,
  paidHistory,
  pendingSubscriptions,
  plusDays,
  rate,
  rollingEnd,
  trialOn,
  unpaidFrom,
} from "../src/engine";
import { Currency } from "../src/exchange";
import { exportBundle, planEvents, seriesInfo } from "../src/calendar";
import { full } from "../src/Focus";
import { effectiveTime } from "../src/events";
import { language, PlainGroup, themes } from "../src/ui";
import BillEditor from "../src/Editor";
import { ask } from "../src/decision";
import { Logo } from "./Logo";
import { TrialManager } from "../src/trials";
import { AccountPane, DataPane, PaymentsPane } from "./MePages";
import {
  GlassButton,
  GlassSearch,
  GlassTabBar,
  GlassTabs,
  PanelGlass,
  Switch,
} from "./glass";
import {
  isZh,
  loadBills,
  loadConfig,
  loadPrefs,
  saveBills,
  saveConfig,
  savePrefs,
  syncBills,
} from "./store";

const pages = ["calendar", "stats", "alerts", "me"] as const;
type Page = (typeof pages)[number];
type MePane =
  | "history"
  | "payments"
  | "data"
  | "account"
  | "preferences"
  | "rates"
  | "notifications";

const labels: Record<Page, [any, string, string]> = {
  calendar: [CalendarDays, "Calendar", "日历"],
  stats: [ChartNoAxesColumn, "Spending", "统计"],
  alerts: [Bell, "Reminders", "提醒"],
  me: [UserRound, "Profile", "我的"],
};

function route(): Page {
  const name = location.hash.slice(2) as Page;
  return pages.includes(name) ? name : "calendar";
}

function go(page: Page) {
  if (route() === page) return;
  location.hash = "#/" + page;
}

export default function App() {
  const [zh, setZh] = React.useState(isZh);
  const [theme, setTheme] = React.useState(
    () =>
      ({ Pearl: "Light", Midnight: "Dark", Graphite: "Dark" })[
        localStorage.billTheme as string
      ] ||
      localStorage.billTheme ||
      "Light",
  );
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [page, setPage] = React.useState(route);
  const [bills, setBills] = React.useState(loadBills);
  const [config, setConfig] = React.useState(loadConfig);
  const [prefs, setPrefs] = React.useState(loadPrefs);
  const [fxStatus, setFxStatus] = React.useState("");
  const [month, setMonth] = React.useState(start(today));
  const [date, setDate] = React.useState(today);
  const [period, setPeriod] = React.useState("Monthly");
  const [hot, setHot] = React.useState(false);
  const [byPrice, setByPrice] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [mePane, setMePane] = React.useState<MePane>("history");
  const [alertKey, setAlertKey] = React.useState<string | null>(null);
  const [alertSettings, setAlertSettings] = React.useState(false);
  const [editing, setEditing] = React.useState<any>(null);
  const [trial, setTrial] = React.useState<any>(null);
  const [accountSection, setAccountSection] = React.useState("account");
  const dirty = React.useRef(false);
  const [statsYear, setStatsYear] = React.useState(false);
  const [statsPick, setStatsPick] = React.useState(0);
  const [undo, setUndo] = React.useState<any[] | null>(null);
  const [flash, setFlash] = React.useState("");
  const money = (n: number) => display(n, config.base);
  const total = (items: any[]) => aggregate(items, config);
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString(zh ? "zh-CN" : "en-US", opts);

  React.useEffect(() => {
    const sync = () => setPage(route());
    addEventListener("hashchange", sync);
    return () => removeEventListener("hashchange", sync);
  }, []);
  React.useEffect(() => {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    localStorage.lang = zh ? "zh-CN" : "en";
  }, [zh]);
  React.useLayoutEffect(() => {
    localStorage.billTheme = theme;
    const root = document.documentElement,
      scheme = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "Dark" || (theme === "System" && scheme.matches);
      root.classList.toggle("dark", dark);
      root.dataset.palette = theme;
    };
    apply();
    scheme.addEventListener("change", apply);
    return () => scheme.removeEventListener("change", apply);
  }, [theme]);
  React.useEffect(() => {
    const reload = (e: StorageEvent) => {
      if (editing || undo) return;
      if (e.key === "bills.v1" || e.key?.startsWith("3kkk.cloud."))
        setBills(loadBills());
    };
    addEventListener("storage", reload);
    return () => removeEventListener("storage", reload);
  }, [editing, undo]);
  React.useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(""), 6000);
    return () => clearTimeout(timer);
  }, [flash]);
  React.useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);
  React.useEffect(() => {
    const timer = setInterval(() => {
      if (!editing && !dirty.current && iso(new Date()) !== iso(today))
        location.reload();
    }, 30000);
    return () => clearInterval(timer);
  }, [editing]);
  React.useEffect(() => {
    void syncBills().then((remote) => {
      if (Array.isArray(remote)) setBills(remote.map(migrate));
    });
  }, []);
  React.useEffect(() => {
    document.querySelectorAll(".land .pane").forEach((pane) => {
      pane.scrollTop = 0;
    });
  }, [page, mePane, alertSettings]);

  function persist(next: any[], previous = bills, message = t("Saved", "已保存")) {
    try {
      const saved = saveBills(next);
      setBills(saved);
      setUndo(previous);
      setFlash(message);
      void syncBills().then((remote) => {
        if (Array.isArray(remote)) setBills(remote.map(migrate));
      });
      return true;
    } catch (e: any) {
      setFlash(
        e?.message === "tooLarge"
          ? t(
              "Cloud limit reached (700 KB). Export a backup and reduce images.",
              "云端账单限 700 KB，请备份后减少图片。",
            )
          : e?.message === "expired"
            ? t("Sign in again to sync.", "登录已失效，请重新登录。")
            : t(
                "Storage full. Export a backup before editing.",
                "本地空间不足，请先导出备份。",
              ),
      );
      return false;
    }
  }

  function configure(next: any) {
    setConfig(saveConfig(next));
  }

  async function refreshRates() {
    setFxStatus("loading");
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
        setFxStatus("done");
        return;
      }
      configure({
        ...config,
        date: data.date,
        rates: { ...data.rates, USD: 1 },
      });
      localStorage.fxChecked = iso(new Date());
      setFxStatus("done");
      setFlash(t("Rates updated", "汇率已更新"));
    } catch {
      setFxStatus("failed");
      setFlash(
        t(
          "Offline or unavailable. Saved rates kept.",
          "汇率服务暂不可用，已保留本地汇率。",
        ),
      );
    }
  }

  React.useEffect(() => {
    if (!config.auto) return;
    const check = () => {
      if (navigator.onLine && localStorage.fxChecked !== iso(new Date()))
        refreshRates();
    };
    check();
    const timer = setInterval(check, 3600000);
    window.addEventListener("online", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
    };
  }, [config.auto]);

  const dueAll = dueList(bills);
  const due = dueAll.filter((b) => b.renewal !== "manual");
  const manual = dueAll.filter((b) => b.renewal === "manual");
  const dayItems = atDay(bills, date);
  const rows = agenda(bills, today, prefs.policy, config, prefs.offsets);
  const pendingAlerts = rows.filter((x) => x.pending);
  const paidAlerts = bills.flatMap((b: any) =>
    (b.payments || []).map((p: any) => ({
      b,
      key: p.due,
      paid: p,
      done: true,
    })),
  );
  const selectedAlert =
    rows.find((x) => x.b.id + x.key === alertKey) ||
    paidAlerts.find((x) => x.b.id + x.key === alertKey) ||
    rows.find((x) => x.pending) ||
    rows[0];

  return (
    <main className="appRoot land">
      <section className="pane primary">
        {page === "calendar" && (
          <CalendarPane
            {...{
              bills,
              month,
              setMonth,
              date,
              setDate,
              period,
              setPeriod,
              hot,
              setHot,
              money,
              total,
              t,
              zh,
              fmt,
              config,
            }}
          />
        )}
        {page === "stats" && (
          <StatsPane
            {...{
              bills,
              config,
              money,
              total,
              t,
              year: statsYear,
              setYear: setStatsYear,
              pick: statsPick,
              setPick: setStatsPick,
            }}
          />
        )}
        {page === "alerts" && (
          <AlertsPane
            {...{
              rows,
              bills,
              t,
              zh,
              selectedAlert,
              setAlertKey,
              setAlertSettings,
              prefs,
              config,
              persist,
            }}
          />
        )}
        {page === "me" && (
          <MePane
            {...{
              t,
              zh,
              bills,
              config,
              mePane,
              setMePane,
            }}
          />
        )}
      </section>

      <section className="pane detail">
        {page === "calendar" && (
          <DayPane
            {...{
              bills,
              date,
              dayItems,
              money,
              total,
              t,
              fmt,
              persist,
              config,
              setEditing,
              due,
              manual,
              byPrice,
              setByPrice,
            }}
          />
        )}
        {page === "stats" && (
          <StatsDetail
            {...{
              bills,
              money,
              total,
              t,
              setEditing,
              year: statsYear,
              pick: statsPick,
            }}
          />
        )}
        {page === "alerts" && alertSettings && (
          <NotifyPane
            {...{
              t,
              prefs,
              setPrefs,
              onSaved: () => setFlash(t("Saved", "已保存")),
              onBack: () => setAlertSettings(false),
            }}
          />
        )}
        {page === "alerts" && !alertSettings && (
          <AlertDetail
            {...{
              item: selectedAlert,
              t,
              zh,
              persist,
              bills,
              config,
              prefs,
              setEditing,
              setTrial,
            }}
          />
        )}
        {page === "me" && mePane === "history" && (
          <HistoryPane
            {...{ bills, query, setQuery, t, setEditing, config }}
          />
        )}
        {page === "me" && mePane === "payments" && (
          <PaymentsPane {...{ bills, config, t, persist }} />
        )}
        {page === "me" && mePane === "data" && (
          <DataPane {...{ bills, config, t, persist, configure }} />
        )}
        {page === "me" && mePane === "account" && (
          <AccountPane
            {...{
              t,
              bills,
              persist,
              onBills: (next: any[]) => setBills(next.map(migrate)),
              section: accountSection,
              setSection: setAccountSection,
            }}
          />
        )}
        {page === "me" && mePane === "preferences" && (
          <section className="appPage">
            <div className="pageTitle">
              <h1>{t("Language & appearance", "语言与外观")}</h1>
            </div>
            <div className="stacked paper">
              <div className="row">
                <b>{t("Language", "语言")}</b>
                <PlainGroup
                  label="Language"
                  items={["en", "zh"]}
                  labels={["English", "简体中文"]}
                  value={zh ? "zh" : "en"}
                  set={(s: string) => setZh(s === "zh")}
                />
              </div>
              <b>{t("Appearance", "外观")}</b>
              <PlainGroup
                label={t("Appearance", "外观")}
                items={themes}
                labels={[
                  t("Light", "浅色"),
                  t("Dark", "深色"),
                  t("System", "跟随系统"),
                ]}
                value={theme}
                set={setTheme}
              />
              <div className="extras">
                {["Aurora", "Mint", "Ocean", "Rose", "Amber", "PearlWhite"].map(
                  (x, i) => (
                    <button
                      type="button"
                      key={x}
                      aria-pressed={theme === x}
                      onClick={() => setTheme(x)}
                    >
                      <span
                        style={{
                          background: [
                            "#b7a0ff",
                            "#60d7ad",
                            "#65aaf7",
                            "#ffaebf",
                            "#ffc456",
                            "#ece9dd",
                          ][i],
                        }}
                      />
                      {t(
                        x === "PearlWhite" ? "Pearl" : x,
                        ["极光", "薄荷", "海洋", "樱花", "琥珀", "珍珠"][i],
                      )}
                      {theme === x && <Check size={15} />}
                    </button>
                  ),
                )}
              </div>
            </div>
          </section>
        )}
        {page === "me" && mePane === "rates" && (
          <RatesPane {...{ t, config, configure, fxStatus, refreshRates }} />
        )}
        {page === "me" && mePane === "notifications" && (
          <NotifyPane
            {...{
              t,
              prefs,
              setPrefs,
              onSaved: () => setFlash(t("Saved", "已保存")),
            }}
          />
        )}
      </section>

      <nav className="island" aria-label={t("Main navigation", "主导航")}>
        <div className="fullBar">
          <GlassTabBar
            surface="hybrid"
            value={page}
            aria-label={t("Sections", "页面")}
            style={{ width: "100%" }}
            onValueChange={go}
            items={pages.map((key) => {
              const [Glyph, en, cn] = labels[key];
              return {
                value: key,
                label: t(en, cn),
                icon: (
                  <i data-page={key}>
                    <Glyph
                      size={25}
                      strokeWidth={key === page ? 2.55 : 1.9}
                      fill={
                        page === key && ["me", "alerts"].includes(key)
                          ? "currentColor"
                          : "none"
                      }
                    />
                    {key === "alerts" && pendingAlerts.length > 0 && (
                      <sup>
                        {pendingAlerts.length > 99
                          ? "99+"
                          : pendingAlerts.length}
                      </sup>
                    )}
                  </i>
                ),
              };
            })}
          />
        </div>
        <GlassButton
          material="tinted"
          className="roundGlass addFloat"
          aria-label={t("Add bill", "添加账单")}
          onClick={() => setEditing({})}
        >
          <Plus />
        </GlassButton>
      </nav>

      {flash && (
        <div role="status" className="notice">
          {flash}
          {undo && (
            <button
              type="button"
              onClick={() => {
                saveBills(undo);
                setBills(undo);
                setUndo(null);
                setFlash("");
              }}
            >
              <Undo2 size={15} />
              {t("Undo", "撤销")}
            </button>
          )}
        </div>
      )}

      {trial && (
        <TrialDialog
          bill={bills.find((b: any) => b.id === trial.id) || trial}
          t={t}
          zh={zh}
          persist={persist}
          bills={bills}
          onClose={() => setTrial(null)}
          onEdit={(b: any) => {
            setTrial(null);
            setEditing(b);
          }}
        />
      )}

      {editing && (
        <Editor
          bill={editing.id ? editing : null}
          t={t}
          zh={zh}
          dirty={dirty}
          base={config.newCurrency || config.base}
          onClose={() => {
            dirty.current = false;
            setEditing(null);
          }}
          onSave={(bill) => {
            if (
              !persist(
                editing.id
                  ? bills.map((b) => (b.id === bill.id ? bill : b))
                  : [...bills, bill],
                bills,
                t("Bill saved", "账单已保存"),
              )
            )
              return;
            dirty.current = false;
            setEditing(null);
          }}
          onDelete={() => {
            if (
              !persist(
                bills.flatMap((b) =>
                  b.id !== editing.id
                    ? [b]
                    : b.payments?.length
                      ? [{ ...b, archived: true }]
                      : [],
                ),
                bills,
                t("Bill deleted", "已删除账单"),
              )
            )
              return;
            dirty.current = false;
            setEditing(null);
          }}
        />
      )}
    </main>
  );
}

function CalendarPane({
  bills,
  month,
  setMonth,
  date,
  setDate,
  period,
  setPeriod,
  hot,
  setHot,
  money,
  total,
  t,
  zh,
  fmt,
  config,
}: any) {
  const annual = period === "Yearly";
  const remaining = pendingSubscriptions(bills, annual);
  const sum = total(remaining);
  const offset = (month.getDay() + 6) % 7;
  const cells =
    Math.ceil((offset + new Date(+start(month, 1) - 1).getDate()) / 7) * 7;
  const grid = Array.from({ length: cells }, (_, i) => {
    const d = new Date(month.getFullYear(), month.getMonth(), i - offset + 1);
    return { d, items: atDay(bills, d) };
  });
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Calendar", "日历")}</h1>
      </div>
      <section className="summary">
        <div className="money">
          {remaining.some((x: any) => x.currency !== config.base) && (
            <span className="approx">≈</span>
          )}
          <strong className="amount">{money(sum)}</strong>
        </div>
        <p>
          {sum === 0 && bills.length > 0
            ? annual
              ? t(
                  "No subscriptions due in the next 12 months",
                  "未来 12 个月无订阅待付",
                )
              : t("No subscriptions left to pay this month", "本月已无订阅待付")
            : annual
              ? t(
                  "Subscriptions due in the next 12 months",
                  "未来 12 个月订阅待付",
                )
              : t("Subscriptions due this month", "本月剩余订阅待付")}
        </p>
        <GlassTabs
          surface="liquid"
          size="sm"
          className="periodGlass"
          aria-label={t("Period", "周期")}
          value={period}
          onValueChange={setPeriod}
          options={[
            { value: "Monthly", label: t("This month", "本月") },
            { value: "Yearly", label: t("Next 12 mo", "未来12个月") },
          ]}
        />
      </section>
      <section className="calendar">
        <div className="rings" aria-hidden>
          {Array.from({ length: 13 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="row month">
          <h2>
            {zh ? (
              <>
                <span>{month.getFullYear()}年 </span>
                {month.getMonth() + 1}月
              </>
            ) : (
              <>
                {fmt(month, { month: "long" })}{" "}
                <span>{month.getFullYear()}</span>
              </>
            )}
          </h2>
          <div className="row arrows">
            {+month !== +start(today) && (
              <button
                type="button"
                className="todayLink"
                onClick={() => {
                  setMonth(start(today));
                  setDate(today);
                }}
              >
                {t("Today", "今天")}
              </button>
            )}
            {[-1, 1].map((n) => (
              <button
                type="button"
                key={n}
                className="circle"
                aria-label={
                  n < 0
                    ? t("Previous month", "上个月")
                    : t("Next month", "下个月")
                }
                onClick={() => {
                  const next = start(month, n);
                  setMonth(next);
                  setDate(next);
                }}
              >
                {n < 0 ? <ChevronLeft /> : <ChevronRight />}
              </button>
            ))}
          </div>
        </div>
        <div className="grid7">
          {t("Mon Tue Wed Thu Fri Sat Sun", "一 二 三 四 五 六 日")
            .split(" ")
            .map((x) => (
              <span className="weekday" key={x}>
                {x}
              </span>
            ))}
          {grid.map(({ d, items }) => {
            const num = d.getDate();
            const n = items.length;
            const strength = hot
              ? Math.min(1, total(items) / (100 * rate(config, config.base)))
              : 0;
            return (
              <button
                type="button"
                key={iso(d)}
                className={
                  "day " +
                  (d.getMonth() !== month.getMonth() ? "outside " : "") +
                  (+today === +d ? "current " : "") +
                  (+date === +d ? "picked" : "")
                }
                style={
                  hot && n
                    ? {
                        background:
                          "hsl(" +
                          (38 - 35 * strength) +
                          " 100% " +
                          (90 - 22 * strength) +
                          "%)",
                      }
                    : undefined
                }
                aria-pressed={+date === +d}
                aria-label={
                  fmt(d, { month: "long", day: "numeric" }) +
                  t(", " + n + " bills", "，" + n + " 笔账单")
                }
                onClick={() => {
                  setDate(d);
                  if (d.getMonth() !== month.getMonth()) setMonth(start(d));
                }}
              >
                {n ? (
                  <span className={"pile p" + Math.min(n, 3)}>
                    {items
                      .slice(0, 3)
                      .reverse()
                      .map((b: any) => (
                        <Logo key={b.id} b={b} />
                      ))}
                    <b className="num">{num}</b>
                    {n > 1 && <b className="counter">{n}</b>}
                    {items.some((b: any) => trialOn(b, d)) && (
                      <b className="trialFlag">{t("Trial", "试用")}</b>
                    )}
                  </span>
                ) : (
                  num
                )}
              </button>
            );
          })}
        </div>
      </section>
      <div className="row heat">
        <div>
          <Flame size={17} color={hot ? "#ff6900" : undefined} />
          {t("Heatmap", "热力图")}
        </div>
        <small>
          {hot
            ? t("Warm when a big bill lands", "金额越高颜色越暖")
            : t("Tiles stay neutral", "日期保持原色")}
        </small>
        <Switch
          label={t("Heatmap", "热力图")}
          size="sm"
          color="#ff7835"
          checked={hot}
          onChange={setHot}
        />
      </div>
    </section>
  );
}

function DayPane({
  bills,
  date,
  dayItems,
  money,
  total,
  t,
  fmt,
  persist,
  config,
  setEditing,
  due,
  manual,
  byPrice,
  setByPrice,
}: any) {
  const shown = byPrice
    ? [...due].sort((a: any, b: any) =>
        converted(b, config).cmp(converted(a, config)),
      )
    : due;
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>
          {fmt(date, { month: "short", day: "numeric", weekday: "long" })}
        </h1>
      </div>
      {dayItems.length > 0 && (
        <p className="muted">
          {money(total(dayItems))}
          {t(" on this day", " · 当天合计")}
        </p>
      )}
      {!dayItems.length && (
        <p className="detailEmpty">{t("No bills on this day.", "当天没有账单。")}</p>
      )}
      {dayItems.map((b: any) => (
        <div key={b.id} className="row entry">
          <button
            type="button"
            onClick={() =>
              setEditing(bills.find((x: any) => x.id === b.id) || b)
            }
          >
            <Logo b={b} />
            <span className="entryName">{b.name}</span>
            {trialOn(b, date) && (
              <span className="tag">{t("Trial", "试用")}</span>
            )}
            <b>
              {b.expiry ? t("Expires", "到期") : display(b.price, b.currency)}
              {b.settled && <small>{t("Paid", "已支付")}</small>}
            </b>
          </button>
          {!b.settled && !b.expiry && !b.archived && (
            <button
              type="button"
              className="paid"
              onClick={() =>
                persist(
                  bills.map((x: any) =>
                    x.id === b.id ? mark(x, date, config) : x,
                  ),
                )
              }
            >
              {t("Paid", "已支付")}
            </button>
          )}
        </div>
      ))}
      <section className="upcoming">
        <div className="row">
          <h2>{t("Upcoming", "即将扣款")}</h2>
          <button
            type="button"
            className="sort"
            onClick={() => setByPrice(!byPrice)}
          >
            {byPrice ? t("By price", "按金额") : t("By date", "按日期")}
            <ChevronDown size={14} />
          </button>
        </div>
        {!shown.length && !manual.length && (
          <div className="blank">
            <b>
              {bills.length
                ? t("You're all caught up", "暂无待付账单")
                : t("No bills yet", "还没有账单")}
            </b>
            <small>
              {bills.length
                ? t(
                    "View inactive bills in Profile → All bills.",
                    "可以在「我的 → 全部账单」查看已暂停或取消的记录。",
                  )
                : t(
                    "Add a bill to see its next payment here.",
                    "添加第一笔订阅后，这里会显示下次扣款。",
                  )}
            </small>
          </div>
        )}
        {shown.map((b: any) => (
          <div key={b.id + ":" + iso(b.date)} className="row entry">
            <button
              type="button"
              onClick={() =>
                setEditing(bills.find((x: any) => x.id === b.id) || b)
              }
            >
              <Logo b={b} />
              <span>
                <strong className="entryName">{b.name}</strong>
                <small>
                  {b.overdue && (
                    <em className="overdue">
                      {t("Overdue", "逾期")}{" "}
                      {b.missed > 1 ? "×" + b.missed : ""} ·{" "}
                    </em>
                  )}
                  {+b.date === +today
                    ? t("Today", "今天")
                    : fmt(b.date, { weekday: "long" })}
                  {t(", ", "，")}
                  {fmt(b.date, { month: "short", day: "numeric" })}
                </small>
              </span>
              <b>{display(b.price, b.currency)}</b>
            </button>
            <button
              type="button"
              className="paid"
              onClick={() =>
                persist(
                  bills.map((x: any) =>
                    x.id === b.id ? mark(x, b.date, config) : x,
                  ),
                )
              }
            >
              {t("Paid", "已支付")}
            </button>
          </div>
        ))}
        {manual.length > 0 && (
          <>
            <h2 className="manualHeading">
              {t("Manual renewals", "待手动续费")}
            </h2>
            {manual.map((b: any) => (
              <div className="row entry" key={b.id}>
                <button
                  type="button"
                  onClick={() =>
                    setEditing(bills.find((x: any) => x.id === b.id) || b)
                  }
                >
                  <Logo b={b} />
                  <span>
                    <strong className="entryName">{b.name}</strong>
                    <small>{iso(b.date)}</small>
                  </span>
                  <b>{display(b.price, b.currency)}</b>
                </button>
                <button
                  type="button"
                  className="paid"
                  onClick={() =>
                    setEditing(bills.find((x: any) => x.id === b.id) || b)
                  }
                >
                  {t("Review", "处理")}
                </button>
              </div>
            ))}
          </>
        )}
      </section>
    </section>
  );
}

function StatsPane({
  bills,
  config,
  money,
  total,
  t,
  year,
  setYear,
  pick,
  setPick,
}: any) {
  const history = paidHistory(bills);
  const months = Array.from({ length: 12 }, (_, i) => {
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
    return { paid, pending, entries, total: total(entries), date: from };
  });
  const shown = months.slice(0, year ? 12 : 6);
  const selected = shown[pick] || shown[0];
  const list = year ? months.flatMap((m) => m.entries) : selected.entries;
  const sum = total(list);
  const paid = total(year ? months[0].paid : selected.paid);
  const max = Math.max(...shown.map((m) => m.total), 1);
  const name = (i: number) =>
    shown[i].date.toLocaleDateString(t("en-US", "zh-CN"), { month: "short" });
  const grouped = new Map<number, any[]>();
  for (const entry of list) {
    const id = entry.billId ?? entry.id;
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id)!.push(entry);
  }
  const items = bills
    .map((b: any) => ({ b, cost: total(grouped.get(b.id) || []) }))
    .filter((x: any) => x.cost > 0);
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
        total([b]) *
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
  const next30 = total(
    bills.flatMap((b: any) =>
      between(b, unpaidFrom(b, today), plusDays(today, 30)),
    ),
  );
  const next12 = total(
    bills.flatMap((b: any) => between(b, unpaidFrom(b, today), rollingEnd())),
  );

  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Spending", "统计")}</h1>
      </div>
      <section className="statHead">
        <div className="row">
          <span>{year ? t("12 months incl. this month", "含本月的 12 个月") : name(pick) + t(" spending", "支出")}</span>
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
              setPick(0);
            }}
          />
        </div>
        <strong>{money(sum)}</strong>
        <small>
          {t("Paid", "已付")} {money(paid)}　{t("Upcoming", "待付")}{" "}
          {money(sum - paid)}
        </small>
      </section>
      <div className="paper forecast">
        <div className="row">
          <b>{t("Spending forecast", "支出趋势")}</b>
          <small>
            {name(pick)} · {money(selected.total)}
          </small>
        </div>
        <div className="bars">
          {shown.map((m, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={i === pick}
              aria-label={name(i) + " " + money(m.total)}
              onClick={() => setPick(i)}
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
            <i key={c.key} style={{ flex: Math.max(c.amount, 0.001) }} />
          ))}
        </div>
        {categories.map((c) => (
          <div key={c.key} className="row">
            <i />
            {c.name}
            <b>{money(c.amount)}</b>
          </div>
        ))}
      </div>
      <section className="paper outlook">
        {[
          year
            ? [t("Annual cost · subscriptions", "订阅年均成本"), avg * 12]
            : [t("Monthly cost · subscriptions", "订阅月均成本"), avg],
          [t("Due in 30 days", "未来 30 天待付"), next30],
          [t("Due in 12 months", "未来 12 个月待付"), next12],
        ].map(([k, v]: any) => (
          <div className="row" key={k}>
            {k}
            <b>{money(v)}</b>
          </div>
        ))}
      </section>
    </section>
  );
}

function rankSpend(bills: any[], entries: any[], total: (items: any[]) => number) {
  const grouped = new Map<any, any[]>();
  for (const entry of entries) {
    const id = entry.billId ?? entry.id;
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id)!.push(entry);
  }
  return bills
    .filter((b: any) => !b.archived)
    .map((b: any) => ({ b, cost: total(grouped.get(b.id) || []) }))
    .filter((x: any) => x.cost > 0)
    .sort((a: any, b: any) => b.cost - a.cost);
}

function RankList({
  title,
  ranked,
  money,
  t,
  setEditing,
}: any) {
  return (
    <section className="menuGroup">
      {title ? <h2>{title}</h2> : null}
      <div className="menu">
        {!ranked.length && (
          <p className="noReminders">
            {t("No spending in this period.", "该时段暂无支出。")}
          </p>
        )}
        {ranked.map(({ b, cost }: any) => (
          <button
            type="button"
            className="billRow"
            key={b.id}
            onClick={() => setEditing(b)}
          >
            <Logo b={b} />
            <strong className="entryName">{b.name}</strong>
            <b>{money(cost)}</b>
          </button>
        ))}
      </div>
    </section>
  );
}

function StatsDetail({
  bills,
  money,
  total,
  t,
  setEditing,
  year,
  pick,
}: any) {
  const history = paidHistory(bills);
  const months = Array.from({ length: 12 }, (_, i) => {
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
    return [...paid, ...pending];
  });
  const entries = year ? months.flat() : months[pick] || months[0];

  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>
          {year
            ? t("Yearly ranking", "年度支出排行")
            : t("Monthly ranking", "月度支出排行")}
        </h1>
      </div>
      <RankList
        ranked={rankSpend(bills, entries, total)}
        money={money}
        t={t}
        setEditing={setEditing}
      />
    </section>
  );
}

function AlertsPane({
  rows,
  bills,
  t,
  zh,
  selectedAlert,
  setAlertKey,
  setAlertSettings,
  prefs,
  config,
  persist,
}: any) {
  const [filter, setFilter] = React.useState(0);
  const completed =
    filter !== 2
      ? []
      : bills.flatMap((b: any) =>
          b.payments.map((p: any) => ({
            b,
            key: p.due,
            paid: p,
            done: true,
          })),
        ).sort((a: any, b: any) => b.paid.paidAt.localeCompare(a.paid.paidAt));
  const list =
    filter === 2
      ? [...rows.filter((x: any) => x.done), ...completed]
      : rows.filter((x: any) => !x.done && (!filter || x.pending));
  const daily = new Map<string, any[]>();
  if (filter !== 2 && prefs.policy?.merge !== false) {
    for (const item of list) {
      if (
        item.sleeping ||
        item.type !== "auto" ||
        (item.days !== 0 && item.big)
      )
        continue;
      const group = daily.get(item.key);
      if (group) group.push(item);
      else daily.set(item.key, [item]);
    }
  }
  const todaysCharges = daily.get(iso(today)) ?? [];
  const chargeTotal = (entries: any[]) =>
    display(
      aggregate(
        entries.map((x) => x.b),
        config,
      ),
      config.base,
    );
  const groups =
    filter === 2
      ? [[t("Handled", "已处理"), list]]
      : [
          [
            t("Overdue", "已过期待确认"),
            list.filter((x: any) => !x.sleeping && x.days < 0),
          ],
          [t("Today", "今天"), list.filter((x: any) => !x.sleeping && !x.days)],
          [
            t("Next 7 days", "未来 7 天"),
            list.filter((x: any) => !x.sleeping && x.days > 0 && x.days <= 7),
          ],
          [
            t("Later", "7 天后"),
            list.filter((x: any) => !x.sleeping && x.days > 7),
          ],
          [t("Snoozed", "稍后提醒"), list.filter((x: any) => x.sleeping)],
        ];

  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Reminders", "提醒")}</h1>
        <GlassButton
          className="roundGlass"
          aria-label={t("Reminder settings", "提醒设置")}
          onClick={() => setAlertSettings(true)}
        >
          <Settings />
        </GlassButton>
      </div>
      <div className="plain">
        {[t("All", "全部"), t("Action needed", "待处理"), t("Handled", "已处理")].map(
          (label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={filter === i}
              onClick={() => setFilter(i)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {!list.length && (
        <div className="blank">{t("Nothing here yet", "暂无提醒")}</div>
      )}
      {groups.map(([label, entries]: any) =>
        entries.length ? (
          <section key={label} className="menuGroup">
            <h2>
              {label}
              <span>{entries.length}</span>
              {entries[0].days === 0 &&
                !entries[0].sleeping &&
                todaysCharges.length > 1 && (
                  <small className="todayTotal">
                    {todaysCharges.length} {t("charges", "笔扣款")} ·{" "}
                    <b>{chargeTotal(todaysCharges)}</b>
                  </small>
                )}
            </h2>
            <div className="menu alerts">
              {entries.map((x: any) => {
                const onDay = x.days === 0 ? [] : (daily.get(x.key) ?? []);
                return (
                  <React.Fragment
                    key={x.b.id + x.key + (x.paid?.paidAt || "")}
                  >
                    {onDay.length > 1 && x === onDay[0] && (
                      <small className="digest">
                        <span>
                          {x.key.slice(5)} · {onDay.length}{" "}
                          {t("charges", "笔扣款")}
                        </span>
                        <b>{chargeTotal(onDay)}</b>
                      </small>
                    )}
                    <button
                      type="button"
                      className="alertItem eventLine"
                      aria-current={
                        selectedAlert &&
                        selectedAlert.b.id + selectedAlert.key ===
                          x.b.id + x.key
                          ? "true"
                          : undefined
                      }
                      onClick={() => {
                        setAlertSettings(false);
                        setAlertKey(x.b.id + x.key);
                      }}
                    >
                      <Logo b={x.b} />
                      <span>
                        <strong className="entryName">
                          {x.paid?.name || x.b.name}
                        </strong>
                        <small>
                          {x.days === 0 && !x.sleeping ? null : x.key + " · "}
                          {x.paid
                            ? t("Paid", "已支付")
                            : x.action === "skip"
                              ? t("Dismissed", "已忽略")
                              : x.done
                                ? t("Expired", "已到期")
                                : x.sleeping
                                  ? t("Until ", "延至 ") + x.action
                                  : full(x, t)}
                        </small>
                      </span>
                      <b>
                        {x.paid
                          ? display(x.paid.price, x.paid.currency)
                          : x.type === "end"
                            ? ""
                            : display(x.b.price, x.b.currency)}
                      </b>
                      <ChevronRight size={14} />
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </section>
        ) : null,
      )}
      <button
        type="button"
        className="minor exportAll"
        onClick={() =>
          exportBundle(bills, prefs, zh, (map: Map<any, any>) =>
            persist(
              bills.map((x: any) =>
                map.has(x.id) ? { ...x, series: map.get(x.id) } : x,
              ),
              bills,
              t("File generated · import manually", "已生成文件，请手动导入"),
            ),
          )
        }
      >
        <CalendarPlus size={16} />
        {t("Export next 12 months (.ics)", "导出未来 12 个月提醒 (.ics)")}
      </button>
      <small className="caption">
        {t(
          "Import into your calendar for reminders when the app is closed. Exports do not sync automatically.",
          "关闭应用后如需提醒，请导入系统日历。导出的事件不会自动同步。",
        )}
      </small>
    </section>
  );
}

function AlertDetail({
  item,
  t,
  zh,
  persist,
  bills,
  config,
  prefs,
  setEditing,
  setTrial,
}: any) {
  const [stopping, stop] = React.useState(false);
  const [until, change] = React.useState(iso(today));
  React.useEffect(() => {
    stop(false);
    change(
      item && item.days >= 0 ? item.key : iso(today),
    );
  }, [item?.b?.id, item?.key, item?.days]);
  if (!item)
    return (
      <section className="appPage">
        <div className="pageTitle">
          <h1>{t("Reminders", "提醒")}</h1>
        </div>
        <p className="detailEmpty">{t("Nothing here yet", "暂无提醒")}</p>
      </section>
    );
  const b = bills.find((x: any) => x.id === item.b.id) || item.b;
  const date = item.key;
  const paid = b.payments.find((p: any) => p.due === date);
  const end = b.renewal === "end";
  const manual = b.renewal === "manual";
  const expired = end && b.nextDate < iso(today);
  const active = !b.paused && !b.canceled && !b.archived;
  const groups = planEvents(b, prefs);
  const stale =
    b.series && seriesInfo(b, groups, prefs).signature !== b.series.signature;
  const save = (patch: any, message: string) =>
    persist(
      bills.map((x: any) => (x.id === b.id ? { ...x, ...patch } : x)),
      bills,
      message,
    );
  const decide = (value: string) =>
    save(
      { decisions: { ...b.decisions, [date]: value } },
      value === "skip"
        ? t("Dismissed", "已忽略本次")
        : t("Snoozed", "已推迟提醒"),
    );
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{b.name}</h1>
      </div>
      <div className="paper recordPane record45">
        <div className="row">
          <Logo b={b} />
          <strong>{b.name}</strong>
          {!end && <b>{display(b.price, b.currency)}</b>}
        </div>
        <small>
          {b.paused
            ? t("Paused", "已暂停")
            : expired
              ? t("Expired", "已到期")
              : end
                ? t("Access until", "权益有效至")
                : manual
                  ? t("Manual renewal", "手动续费")
                  : b.frequency === "Once"
                    ? t("One time", "一次性")
                    : t("Auto charge", "自动扣费")}{" "}
          · {date}
          {paid && t(" · Paid", " · 已支付")}
        </small>
        {(b.purpose || b.channel) && (
          <small>{[b.purpose, b.channel].filter(Boolean).join(" · ")}</small>
        )}
        {b.notes && <p>{b.notes}</p>}
        {b.manageUrl && /^https:\/\//i.test(b.manageUrl) && (
          <a target="_blank" rel="noopener noreferrer" href={b.manageUrl}>
            {t("Manage with provider", "前往服务商管理")} ·{" "}
            {new URL(b.manageUrl).hostname} <ExternalLink size={14} />
          </a>
        )}
        <div className="actions">
          <button type="button" className="minor" onClick={() => setEditing(b)}>
            {t("Edit bill", "编辑账单")}
          </button>
          {b.isTrial ? (
            <button type="button" className="solid" onClick={() => setTrial(b)}>
              {t("Manage trial", "管理试用")}
            </button>
          ) : active && !paid && !end ? (
            <button
              type="button"
              className="solid"
              onClick={() =>
                save(
                  mark(b, local(date), config),
                  t("Payment recorded", "已记录付款"),
                )
              }
            >
              {manual ? t("Renewed", "已续费") : t("Paid", "标记已支付")}
            </button>
          ) : (
            <span />
          )}
        </div>
        {active && !expired && !paid && (
          <>
            {b.decisions?.[date] ? (
              <button
                type="button"
                className="minor"
                onClick={() => {
                  const decisions = { ...b.decisions };
                  delete decisions[date];
                  save({ decisions }, t("Restored", "已恢复提醒"));
                }}
              >
                {t("Restore this reminder", "恢复本次提醒")}
              </button>
            ) : (
              <div className="actions">
                <button
                  type="button"
                  className="minor"
                  onClick={() => decide(iso(plusDays(today, 1)))}
                >
                  {t("Tomorrow", "明天提醒")}
                </button>
                <button
                  type="button"
                  className="minor"
                  onClick={() => decide("skip")}
                >
                  {t("Dismiss once", "忽略本次")}
                </button>
              </div>
            )}
            <button
              type="button"
              className="minor"
              onClick={() =>
                save({ muted: !b.muted }, t("Updated", "已更新提醒"))
              }
            >
              {b.muted
                ? t("Enable reminders", "开启此项提醒")
                : t("Mute this bill", "关闭此项提醒")}
            </button>
          </>
        )}
        {active && !end && b.frequency !== "Once" && (
          <button
            type="button"
            className="minor"
            onClick={() => stop(!stopping)}
          >
            {manual
              ? t("Do not renew", "到期不续费")
              : t("Auto-renewal turned off", "已关闭自动续费")}
          </button>
        )}
        {stopping && (
          <div className="recordPane">
            <label>
              {t("Access ends", "权益有效至")}
              <input
                type="date"
                min={iso(today)}
                max="2199-12-31"
                value={until}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <small>
              {t(
                "Cancel with your provider first. This stops forecasts only. Remove old calendar events manually.",
                "请先在服务商处关闭续费。此处只停止扣费预测，保留到期提醒和付款记录。旧日历事件需手动移除。",
              )}
            </small>
            <button
              type="button"
              className="solid"
              disabled={!until || until < iso(today) || until > "2199-12-31"}
              onClick={() =>
                save(
                  {
                    renewal: "end",
                    nextDate: until,
                    billingDay: +until.slice(-2),
                    stopped: iso(today),
                    demo: false,
                    decisions: {},
                  },
                  t("Access retained", "已保留剩余权益"),
                )
              }
            >
              {t("Confirm", "确认不再续费")}
            </button>
          </div>
        )}
        {end && (
          <button type="button" className="minor" onClick={() => setEditing(b)}>
            {t("Edit to resume tracking", "修改续费方式以恢复跟踪")}
          </button>
        )}
        {groups.length > 0 && (
          <>
            <button
              type="button"
              className="minor"
              onClick={() =>
                exportBundle([b], prefs, zh, (map: Map<any, any>) =>
                  persist(
                    bills.map((x: any) =>
                      map.has(x.id) ? { ...x, series: map.get(x.id) } : x,
                    ),
                    bills,
                    t(
                      "File generated · import manually",
                      "已生成文件，请手动导入",
                    ),
                  ),
                )
              }
            >
              {stale
                ? t("Update calendar file", "更新日历文件")
                : b.series
                  ? t("Download again", "重新下载日历文件")
                  : t("Export to calendar (.ics)", "导出至日历 (.ics)")}
            </button>
            {b.series &&
              !stale &&
              (b.series.status === "confirmed" ? (
                <small>{t("Import confirmed", "已确认导入日历")}</small>
              ) : (
                <button
                  type="button"
                  className="minor"
                  onClick={() =>
                    save(
                      { series: { ...b.series, status: "confirmed" } },
                      t("Saved", "已保存"),
                    )
                  }
                >
                  {t("I imported it", "我已导入")}
                </button>
              ))}
          </>
        )}
        {b.changes?.length > 0 && <b>{t("Previous prices", "历史价格")}</b>}
        {b.changes
          ?.slice()
          .reverse()
          .map((c: any, i: number) => (
            <div className="row" key={i}>
              {c.on}
              <b>{display(c.price, c.currency)}</b>
            </div>
          ))}
        {b.payments.length > 0 && <b>{t("Payments", "历史付款")}</b>}
        {b.payments
          .slice()
          .reverse()
          .map((p: any) => (
            <div className="row" key={p.due}>
              {p.paidAt}
              <b>{display(p.price, p.currency)}</b>
            </div>
          ))}
      </div>
    </section>
  );
}

function MePane({ t, zh, bills, config, mePane, setMePane }: any) {
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Profile", "我的")}</h1>
      </div>
      <section className="menuGroup">
        <h2>{t("Subscriptions", "订阅管理")}</h2>
        <div className="menu">
          <button
            type="button"
            aria-current={mePane === "history" ? "page" : undefined}
            onClick={() => setMePane("history")}
          >
            <Receipt size={18} />
            {t("All bills", "全部账单")}
            <small>{bills.filter((b: any) => !b.archived).length}</small>
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            aria-current={mePane === "payments" ? "page" : undefined}
            onClick={() => setMePane("payments")}
          >
            <History size={18} />
            {t("Payment history", "付款历史")}
            <small>{paidHistory(bills).length}</small>
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            aria-current={mePane === "data" ? "page" : undefined}
            onClick={() => setMePane("data")}
          >
            <Database size={18} />
            {t("Data & backups", "数据与备份")}
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            aria-current={mePane === "account" ? "page" : undefined}
            onClick={() => setMePane("account")}
          >
            <Cloud size={18} />
            {t("Account & sync", "账户与同步")}
            <ChevronRight size={16} />
          </button>
        </div>
      </section>
      <section className="menuGroup">
        <h2>{t("Preferences", "偏好设置")}</h2>
        <div className="menu">
          <button
            type="button"
            aria-current={mePane === "preferences" ? "page" : undefined}
            onClick={() => setMePane("preferences")}
          >
            <Settings size={18} />
            {t("Language & appearance", "语言与外观")}
            <small>{zh ? "简体中文" : "English"}</small>
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            aria-current={mePane === "rates" ? "page" : undefined}
            onClick={() => setMePane("rates")}
          >
            <Wallet size={18} />
            {t("Currency & rates", "货币与汇率")}
            <small>{config.base}</small>
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            aria-current={mePane === "notifications" ? "page" : undefined}
            onClick={() => setMePane("notifications")}
          >
            <Bell size={18} />
            {t("Reminder settings", "提醒设置")}
            <ChevronRight size={16} />
          </button>
        </div>
      </section>
    </section>
  );
}

function RatesPane({ t, config, configure, fxStatus, refreshRates }: any) {
  const [unit, setUnit] = React.useState(
    config.base === "USD" ? "CNY" : config.base,
  );
  const [value, setValue] = React.useState("");
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Currency & rates", "货币与汇率")}</h1>
      </div>
      <div className="settingsBody">
        <form
          className="tool"
          aria-labelledby="rates-title"
          onSubmit={(e) => e.preventDefault()}
        >
          <h2 id="rates-title" className="sr">
            {t("Currency & rates", "货币与汇率")}
          </h2>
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
          <div className="switchRow">
            <Switch
              label={t("Refresh daily when online", "联网时每日自动更新")}
              labelSide="left"
              size="sm"
              checked={!!config.auto}
              onChange={(auto) => configure({ ...config, auto })}
            />
          </div>
          <button
            type="button"
            className="minor"
            disabled={fxStatus === "loading"}
            onClick={refreshRates}
          >
            {fxStatus === "loading"
              ? t("Updating…", "更新中…")
              : t("Refresh rates", "立即更新汇率")}
          </button>
          <label>
            {t("Manual rate · 1 USD equals", "手动设置 · 1 美元等于")}
            <div className="pair">
              <input
                type="number"
                min="0.000001"
                step="any"
                name="manualRate"
                value={value}
                placeholder={String(rate(config, unit))}
                onChange={(e) => setValue(e.target.value)}
              />
              <select
                aria-label={t("Currency", "货币")}
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  setValue("");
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
              type="button"
              className="minor"
              disabled={!(+value >= 0.000001 && +value <= 10000000)}
              onClick={() => {
                configure({
                  ...config,
                  manual: { ...config.manual, [unit]: +value },
                });
                setValue("");
              }}
            >
              {t("Apply", "应用")}
            </button>
            <button
              type="button"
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
        </form>
      </div>
    </section>
  );
}

function NotifyPane({ t, prefs, setPrefs, onSaved, onBack }: any) {
  const saved = {
    time: "09:00",
    offsets: [0],
    email: false,
    ...prefs,
  };
  const [policy, setPolicy] = React.useState({
    ...standard,
    ...saved.policy,
  });
  const [time, setTime] = React.useState(saved.time);
  const [offsets, setOffsets] = React.useState<number[]>(saved.offsets);
  const toggle = (key: string, n: number) =>
    setPolicy({
      ...policy,
      [key]: policy[key].includes(n)
        ? policy[key].filter((i: number) => i !== n)
        : [...policy[key], n],
    });
  return (
    <section className="appPage">
      <div className="pageTitle">
        {onBack && (
          <GlassButton
            className="roundGlass"
            aria-label={t("Back", "返回")}
            onClick={onBack}
          >
            <ChevronLeft />
          </GlassButton>
        )}
        <h1>{t("Reminder settings", "提醒设置")}</h1>
      </div>
      <div className="settingsBody">
        <form
          className="tool alerts"
          onSubmit={(e) => {
            e.preventDefault();
            const next = { ...prefs, policy, offsets, time };
            savePrefs(next);
            setPrefs(next);
            onSaved();
          }}
        >
          <div className="switchRow">
            <Switch
              label={t(
                "In-app reminders · browser and system notifications",
                "应用内提醒（浏览器提醒、调用系统通知）",
              )}
              labelSide="left"
              size="sm"
              checked={!!policy.enabled}
              onChange={(enabled) => setPolicy({ ...policy, enabled })}
            />
          </div>
          <div className="switchRow">
            <Switch
              label={t("Group daily charges", "合并同日普通扣款摘要")}
              labelSide="left"
              size="sm"
              checked={!!policy.merge}
              onChange={(merge) => setPolicy({ ...policy, merge })}
            />
          </div>
          <label>
            {t("Calendar / daily reminder time", "日历与每日提醒时间")}
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <div className="pair">
            {["quietStart", "quietEnd"].map((k, i) => (
              <label key={k}>
                {i ? t("Quiet until", "勿扰结束") : t("Quiet from", "勿扰开始")}
                <input
                  type="time"
                  value={policy[k]}
                  onChange={(e) =>
                    setPolicy({ ...policy, [k]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <small>
            {t("Same-day reminder time · ", "当天实际提醒时间 · ")}
            {effectiveTime(time, policy)}{" "}
            {t(
              "· Set equal times to disable quiet hours.",
              "· 起止时间相同可关闭勿扰。",
            )}
          </small>
          <label>
            {t("Large charge threshold · 0 off", "大额扣款阈值 · 0 关闭")}
            <input
              type="number"
              min={0}
              value={policy.large}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  large: Math.max(0, Number(e.target.value)),
                })
              }
            />
          </label>
          {["trial", "auto", "manual", "annual"].map((key, i) => (
            <div key={key}>
              <b>
                {
                  [
                    t("Trial", "试用结束"),
                    t("Automatic", "自动扣费"),
                    t("Manual / expiry", "手动续费与到期"),
                    t("Annual", "年度续费"),
                  ][i]
                }
              </b>
              <div className="plain">
                {[1, 3, 7, 14, 30].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={policy[key].includes(n)}
                    onClick={() => toggle(key, n)}
                  >
                    {n}
                    {t("d", "天")}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <small>
            {t(
              "Due day always included. Individual overrides take precedence. Imported events must be updated manually.",
              "始终包含到期当天。单笔自定义优先。已导入的日历事件需手动更新。",
            )}
          </small>
          <small>
            {t(
              "Extra reminders in addition to each bill’s own setting",
              "在每笔账单的提醒日期之外追加提醒",
            )}
          </small>
          <div className="plain">
            {[1, 3, 7, 14].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={offsets.includes(n)}
                onClick={() =>
                  setOffsets(
                    offsets.includes(n)
                      ? offsets.filter((v) => v !== n)
                      : [...offsets, n],
                  )
                }
              >
                {n + t("d", "天")}
              </button>
            ))}
          </div>
          <small>
            {t(
              "Guest mode uses in-app and imported calendar reminders. No background push.",
              "本机模式可用应用内提醒和日历导出，不提供后台推送。",
            )}
          </small>
          <button className="minor" type="submit">
            {t("Save reminders", "保存提醒")}
          </button>
        </form>
      </div>
    </section>
  );
}

function HistoryPane({ bills, query, setQuery, t, setEditing, config }: any) {
  const [canceledOnly, setCanceledOnly] = React.useState(false);
  const [filter, setFilter] = React.useState("");
  const [order, setOrder] = React.useState("date");
  const q = query.trim().toLowerCase();
  const list = bills
    .filter((b: any) => !b.archived && (!canceledOnly || b.canceled))
    .filter(
      (b: any) =>
        [b.name, b.purpose, b.channel, b.notes]
          .join(" ")
          .toLowerCase()
          .includes(q) &&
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
          : iso(nextFrom(a) ?? local(a.nextDate)).localeCompare(
              iso(nextFrom(b) ?? local(b.nextDate)),
            ),
    );
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("All bills", "全部账单")}</h1>
      </div>
      <div className="plain">
        {[t("All bills", "全部账单"), t("Canceled", "已取消")].map(
          (label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={canceledOnly === !!i}
              onClick={() => setCanceledOnly(!!i)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      <label className="searchGlass" data-glass-host="">
        <GlassSearch />
        <span className="sr">{t("Search bills", "搜索账单")}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search name, channel or tag", "搜索名称、渠道或用途")}
        />
      </label>
      <div className="pair">
        <select
          aria-label={t("Filter", "筛选")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["", "auto", "manual", "end", "paused", "trial"].map((v, i) => (
            <option key={v} value={v}>
              {t(
                ["All", "Automatic", "Manual", "Ending", "Paused", "Trials"][i],
                ["全部类型", "自动续费", "手动续费", "到期结束", "暂停", "试用"][
                  i
                ],
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Sort", "排序")}
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        >
          <option value="date">{t("Date", "按日期")}</option>
          <option value="price">{t("Price", "按金额")}</option>
          <option value="name">{t("Name", "按名称")}</option>
        </select>
      </div>
      {canceledOnly && !bills.some((b: any) => b.canceled && !b.archived) && (
        <small>{t("No canceled subscriptions.", "暂无已取消的订阅。")}</small>
      )}
      <div className="menu">
        {list.map((b: any) => (
          <button
            type="button"
            className="billRow"
            key={b.id}
            onClick={() => setEditing(b)}
          >
            <Logo b={b} />
            <span>
              <strong className="entryName">{b.name}</strong>
              <small>
                {b.nextDate} · {b.frequency}
              </small>
            </span>
            <b>
              {b.canceled
                ? t("Canceled", "已取消")
                : b.paused
                  ? t("Paused", "已暂停")
                  : display(b.price, b.currency)}
            </b>
          </button>
        ))}
      </div>
    </section>
  );
}

function TrialDialog({ bill, t, zh, persist, bills, onClose, onEdit }: any) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const update = (fields: any, message?: string) =>
    persist(
      bills.map((x: any) => (x.id === bill.id ? { ...x, ...fields } : x)),
      bills,
      message || t("Saved", "已保存"),
    );
  return (
    <dialog
      ref={ref}
      className="panel landTrial"
      aria-labelledby="trial-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="heading">
        <GlassButton
          className="roundGlass"
          aria-label={t("Close", "关闭")}
          onClick={onClose}
        >
          <X />
        </GlassButton>
        <h2 id="trial-title">{t("Manage trial", "管理试用")}</h2>
      </div>
      <TrialManager
        b={bill}
        t={t}
        zh={zh}
        Logo={Logo}
        edit={() => onEdit(bill)}
        update={(v: any) => update(v)}
        commit={(v: any, msg: string) => {
          if (update(v, msg)) onClose();
        }}
        remove={() => {
          persist(
            bills.flatMap((x: any) =>
              x.id !== bill.id
                ? [x]
                : x.payments?.length
                  ? [{ ...x, archived: true }]
                  : [],
            ),
            bills,
            t("Record deleted", "已删除账单记录"),
          );
          onClose();
        }}
      />
    </dialog>
  );
}

function Editor({ bill, t, zh, dirty, base, onClose, onSave, onDelete }: any) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const close = async () => {
    if (
      dirty.current &&
      !(await ask(t("Discard edits?", "放弃编辑？")))
    )
      return;
    dirty.current = false;
    onClose();
  };
  return (
    <language.Provider value={zh}>
      <dialog
        ref={ref}
        className="panel panel-edit landEditor"
        aria-labelledby="editor-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="row heading">
          <button
            data-glass-host=""
            type="button"
            aria-label={t("Close", "关闭")}
            className="roundGlass glassClose"
            onClick={close}
          >
            <PanelGlass />
            <X />
          </button>
          <h2 id="editor-title">
            {bill ? t("Edit bill", "编辑账单") : t("Add bill", "添加账单")}
          </h2>
          <GlassButton
            type="button"
            material="tinted"
            className="roundGlass saveGlass"
            aria-label={
              bill ? t("Save changes", "保存修改") : t("Add bill", "添加账单")
            }
            onClick={() =>
              document
                .querySelector<HTMLFormElement>("#billForm")
                ?.requestSubmit()
            }
          >
            <Check />
          </GlassButton>
        </div>
        <BillEditor
          draft={null}
          dirty={dirty}
          manage={() => {
            if (bill?.manageUrl && /^https:\/\//i.test(bill.manageUrl))
              window.open(bill.manageUrl, "_blank", "noopener,noreferrer");
          }}
          initial={bill}
          view={onClose}
          onSave={onSave}
          onDelete={onDelete}
          base={base}
        />
      </dialog>
    </language.Provider>
  );
}
