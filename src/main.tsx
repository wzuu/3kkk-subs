import {
  Dock,
  Welcome,
  Feedback,
  Status,
  PageTitle,
  Menu,
  useRoute,
  goTo,
} from "./pages";
import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "./style.css";
import "./app.css";
import { GlassButton as Button } from "./components/liquid-glass/glass-button";

import { GlassSlideToConfirm } from "./components/liquid-glass/glass-slide-to-confirm";
import { Switch } from "./components/liquid-glass/controls/Switch";
import { createPortal } from "react-dom";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CalendarPlus,
  Clock3,
  Flame,
  X,
  Check,
  Mic,
  ShieldCheck,
  CalendarDays,
  Undo2,
} from "lucide-react";
import {
  brands,
  art,
  iso,
  local,
  start,
  today,
  nextDay,
  demo,
  storageKey,
  download,
} from "./model";
import { Tools, Currency, useExchange } from "./finance";
import { Library, identify, Glyph } from "./icons";
import {
  between,
  display,
  dueList,
  aggregate,
  atDay,
  mark,
  migrate,
  converted,
  rate,
  places,
  frequencies,
  nextFrom,
  trialOn as activeTrial,
} from "./engine";

type Bill = {
  name: string;
  price: number;
  billingDay: number;
  icon: string;
  id: number;
  nextDate: string;
  category: string;
  frequency: string;
  notes: string;
  color: string;
  isTrial: boolean;
  remindBeforeDays: number;
  currency: string;
  payments: any[];
  image?: string;
  website?: string;
  paused?: boolean;
  archived?: boolean;
  interval?: number;
  demo?: boolean;
};
const language = React.createContext(false);
const useText = () => {
  const zh = React.useContext(language);
  return (en: string, cn: string) => (zh ? cn : en);
};
const themes = ["Light", "Dark", "System"];
function Panel({ kind, close, children }: any) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={"panel panel-" + kind}
      aria-labelledby="panel-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.target === e.currentTarget &&
          (e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom)
        )
          close();
      }}
    >
      {children}
    </dialog>,
    document.body,
  );
}
function PlainGroup({ label, items, labels = items, value, set }: any) {
  return (
    <div className="plain" role="group" aria-label={label}>
      {items.map((x: string, i: number) => (
        <button
          type="button"
          key={x}
          aria-pressed={x === value}
          onClick={() => set(x)}
        >
          {labels[i]}
        </button>
      ))}
    </div>
  );
}
function Logo({ b }: { b: Pick<Bill, "icon" | "name" | "color" | "image"> }) {
  const k = b.icon;
  return (
    <span
      aria-hidden
      className="logo"
      style={{
        background: b.color,
        color: ["spotify", "notion"].includes(k) ? "#101215" : "white",
      }}
    >
      {b.image ? (
        <img alt="" src={b.image} />
      ) : k.startsWith("si-") ? (
        <Glyph icon={k} color={b.color} />
      ) : Object.hasOwn(art, k) ? (
        <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: art[k] }} />
      ) : k === "custom" ? (
        b.name[0] || "+"
      ) : (
        <svg viewBox="0 0 24 24">
          <use href={"#i-" + k} />
        </svg>
      )}
    </span>
  );
}
function Amount({ value }: { value: string }) {
  return (
    <strong
      key={value}
      aria-label={value}
      className={value.length > 10 ? "amount long" : "amount"}
      style={{
        fontSize:
          "min(" +
          Math.min(46, 299 / value.length) +
          "px," +
          Math.min(10.6, 62 / value.length) +
          "vw)",
      }}
    >
      {[...value].map((x, i) => (
        <span key={i} aria-hidden>
          {/\d/.test(x) ? (
            <span
              data-roll={[3, 2, 1].map((n) => (+x + n) % 10).join("\n")}
              style={{ animationDelay: i * 25 + "ms" }}
            >
              {x}
            </span>
          ) : (
            x
          )}
        </span>
      ))}
    </strong>
  );
}
function App() {
  const [zh, setZh] = state(
    (localStorage.lang ?? navigator.language).startsWith("zh"),
  );
  const [theme, setTheme] = state(
    () =>
      ({ Pearl: "Light", Midnight: "Dark", Graphite: "Dark" })[
        localStorage.billTheme as string
      ] ||
      localStorage.billTheme ||
      "Light",
  );
  useEffect(() => {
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
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#151517" : "#f8f9fb");
    };
    apply();
    scheme.addEventListener("change", apply);
    return () => scheme.removeEventListener("change", apply);
  }, [theme]);
  return (
    <language.Provider value={zh}>
      <Home {...{ zh, setZh, theme, setTheme }} />
    </language.Provider>
  );
}
import {
  Account,
  Alerts,
  Policy,
  initialBills,
  profileKey,
  useCloud,
  dueAlerts,
} from "./cloud";
function Home({ zh, setZh, theme, setTheme }: any) {
  const direction = React.useRef(0);
  const t = useText();
  const page = useRoute(t);
  const exchange = useExchange();
  const { config } = exchange;
  const money = (n: number) => display(n, config.base).replace("CN¥", "¥");
  const total = (items: any[]) => aggregate(items, config);
  const [bills, update] = state<Bill[]>(() =>
    (initialBills() ?? demo()).map(migrate),
  );
  const [newUser, welcome] = state(
    () => profileKey() === "guest" && !localStorage.getItem(storageKey),
  );
  function persist(list: Bill[]) {
    try {
      cloud.persist(list);
      update(list);
      welcome(false);
      return true;
    } catch (e: any) {
      if (e.message === "tooLarge") {
        alert(
          t(
            "Cloud limit reached (700 KB). Export a backup and reduce images.",
            "云端账单限 700 KB，请备份后减少图片。",
          ),
        );
        return false;
      }
      alert(
        t(
          "Storage full. Export a backup before editing.",
          "本地空间不足，请先导出备份。",
        ),
      );
      return false;
    }
  }

  const [month, go] = state(start(today)),
    [period, change] = state("Monthly"),
    [hot, heat] = state(false),
    [byPrice, sort] = state(false);
  const [modal, show] = state(""),
    [date, choose] = state(today),
    [bill, edit] = state<Bill>(),
    [undo, setUndo] = state<{ prev: Bill[]; msg: string; fx?: any }>();
  const cloud = useCloud(
    t,
    (list: Bill[]) => {
      update(list);
      setUndo(undefined);
      if (modal === "edit") show("");
    },
    modal === "edit" || !!undo,
  );
  const [, redraw] = state(0);
  const alertCount = dueAlerts(bills).length;
  useEffect(() => {
    function notify(e: MessageEvent) {
      if (e.data === "reminders") goTo("alerts");
    }
    if (location.search.includes("reminders=1")) goTo("alerts");
    navigator.serviceWorker?.addEventListener("message", notify);
    return () =>
      navigator.serviceWorker?.removeEventListener("message", notify);
  }, []);
  useEffect(() => {
    function reload(e: StorageEvent) {
      if (profileKey() !== "guest") return;
      if (e.key === storageKey && e.newValue) {
        update(JSON.parse(e.newValue).map(migrate));
        setUndo(undefined);
        show("");
        welcome(false);
      }
    }
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);

  useEffect(() => {
    if (undo) {
      const timer = setTimeout(() => setUndo(undefined), 6000);
      return () => clearTimeout(timer);
    }
  }, [undo]);
  useEffect(() => {
    const h = setInterval(() => {
      if (!modal && iso(new Date()) !== iso(today)) location.reload();
    }, 30000);
    return () => clearInterval(h);
  }, [modal]);
  useEffect(() => {
    show("");
  }, [page]);
  const dirty = React.useRef(false);
  const confirmExit = () =>
    !dirty.current ||
    confirm(t("Discard unsaved changes?", "放弃尚未保存的修改？"));
  const close = () => {
    dirty.current = false;
    show("");
    if (history.state?.sheet) history.back();
  };
  const dismiss = () => {
    if (confirmExit()) close();
  };
  useEffect(() => {
    if (!modal) return;
    if (!history.state?.sheet) {
      history.replaceState({ ...history.state, y: scrollY }, "");
      history.pushState({ ...history.state, sheet: true }, "");
    }
    const pop = () => {
      if (!confirmExit()) {
        history.pushState({ ...history.state, sheet: true }, "");
        return;
      }
      dirty.current = false;
      show("");
    };
    const unload = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("beforeunload", unload);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("beforeunload", unload);
    };
  }, [modal]);
  useEffect(() => {
    if (!modal && history.state?.sheet)
      history.replaceState({ ...history.state, sheet: false }, "");
  }, [modal]);

  function commit(next: Bill[], msg: string, restore?: any) {
    if (!persist(next.map(migrate))) return false;
    if (restore) exchange.configure({ ...restore, auto: config.auto });
    setUndo({ prev: bills, msg, fx: restore ? config : undefined });
    close();
    return true;
  }
  function open(b?: Bill) {
    edit(b);
    show("edit");
  }
  function remove(b: Bill, msg: string) {
    commit(
      bills.flatMap((i) =>
        i.id !== b.id
          ? [i]
          : i.payments.length
            ? [{ ...i, archived: true }]
            : [],
      ),
      msg,
    );
  }
  const due = React.useMemo(() => dueList(bills), [bills]);
  const remaining = bills
    .filter((b) => b.category === "Subscription")
    .flatMap((b) => between(b, today, start(today, 1)));
  const sum = total(remaining);

  const annual = period === "Yearly";
  const trial = due.find((b) => b.isTrial && !b.overdue);
  const days = trial ? Math.round((+trial.date - +today) / 86400000) : 0;
  const when = days
    ? t("in " + days + (days === 1 ? " day" : " days"), days + " 天后")
    : t("today", "今天");
  const count = due.filter(
    (b) => b.isTrial && trial && +b.date === +trial.date,
  ).length;
  const trialText = t(
    count + " free trial" + (count === 1 ? "" : "s") + " renewing " + when,
    count + " 项免费试用将于" + when + "续费",
  );
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString(zh ? "zh-CN" : "en-US", opts);
  const dayName = (d: Date) => fmt(d, { month: "short", day: "numeric" });
  const offset = (month.getDay() + 6) % 7;
  const cells =
    Math.ceil((offset + new Date(+start(month, 1) - 1).getDate()) / 7) * 7;
  const details = atDay(bills, date);
  const dayTitle =
    (details.length ? money(total(details)) + t(" on ", " · ") : "") +
    fmt(date, { month: "short", year: "numeric", day: "numeric" });
  const title =
    modal === "day"
      ? dayTitle
      : modal === "settings"
        ? t("Settings", "设置")
        : bill
          ? t("Edit bill", "编辑账单")
          : t("Add bill", "添加账单");
  return (
    <main className="appRoot">
      <Status {...{ t, cloud, page }} />
      {page === "calendar" && newUser ? (
        <Welcome {...{ t, bills, zh, setZh, persist, Logo }} />
      ) : page === "calendar" ? (
        <>
          <header className="brandHeader">
            <h1>
              <img src="/bills.svg" width="30" height="30" alt="" />
              三块订阅
            </h1>
          </header>
          <section className="summary">
            <div className="money">
              <Amount value={money(sum * (annual ? 12 : 1))} />
              <span>{annual ? t("/yr", "/年") : t("/mo", "/月")}</span>
            </div>
            <p>
              {annual
                ? t(
                    "Equivalent monthly " + money(sum) + "/mo",
                    "折合每月 " + money(sum),
                  )
                : t("Remaining this month", "本月剩余待付")}
              {remaining.some((x) => x.currency !== config.base) && (
                <span className="fxnote"> · ≈ {config.base}</span>
              )}
            </p>
            <PlainGroup
              label={t("Period", "周期")}
              items={["Monthly", "Yearly"]}
              labels={[t("Monthly", "每月"), t("Yearly", "每年")]}
              value={period}
              set={change}
            />
          </section>
          {trial && (
            <section className="trial">
              <div className="intro">
                <Logo b={trial} />
                <div>
                  <h3>{trial.name}</h3>
                  <p>
                    {t(
                      "Ends " + when + " · Cancel before renewal",
                      when + "到期 · 请在续费前取消",
                    )}
                  </p>
                  <p>
                    {t("Renews at ", "续费金额 ")}
                    <b>{display(trial.price, trial.currency)}</b>
                  </p>
                </div>
                <span className="tag" title={trialText} aria-label={trialText}>
                  <Clock3 size={12} />
                  {t("Trial", "试用")}
                </span>
              </div>
              <div className="actions">
                <button className="gold" onClick={() => download(trial, zh)}>
                  <CalendarPlus size={16} />
                  {t("Add to Calendar (.ics)", "添加到日历 (.ics)")}
                </button>
                <button
                  onClick={() =>
                    remove(trial, t("Trial canceled", "试用已取消"))
                  }
                >
                  {t("Mark canceled", "标记已取消")}
                </button>
              </div>
            </section>
          )}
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
                    className="todayLink"
                    onClick={() => {
                      direction.current = 0;
                      go(start(today));
                    }}
                  >
                    {t("Today", "今天")}
                  </button>
                )}
                {[-1, 1].map((n) => (
                  <button
                    key={n}
                    className="circle"
                    aria-label={
                      n < 0
                        ? t("Previous month", "上个月")
                        : t("Next month", "下个月")
                    }
                    onClick={() => {
                      direction.current = n;
                      go(start(month, n));
                    }}
                  >
                    {n < 0 ? <ChevronLeft /> : <ChevronRight />}
                  </button>
                ))}
              </div>
            </div>
            <div
              key={iso(month)}
              className={
                "grid7 " +
                (direction.current > 0
                  ? "next"
                  : direction.current < 0
                    ? "prev"
                    : "")
              }
            >
              {t("Mon Tue Wed Thu Fri Sat Sun", "一 二 三 四 五 六 日")
                .split(" ")
                .map((x) => (
                  <span className="weekday" key={x}>
                    {x}
                  </span>
                ))}
              {Array.from({ length: cells }, (_, i) => {
                const d = new Date(
                    month.getFullYear(),
                    month.getMonth(),
                    i - offset + 1,
                  ),
                  num = d.getDate();
                const items = atDay(bills, d),
                  n = items.length;
                const strength = hot
                  ? Math.min(
                      1,
                      total(items) / (100 * rate(config, config.base)),
                    )
                  : 0;
                return (
                  <button
                    key={iso(d)}
                    className={
                      "day " +
                      (d.getMonth() !== month.getMonth() ? "outside " : "") +
                      (+today === +d ? "current" : "")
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
                        : {}
                    }
                    aria-label={
                      fmt(d, { month: "long", day: "numeric" }) +
                      t(
                        ", " + n + " bill" + (n === 1 ? "" : "s"),
                        "，" + n + " 笔账单",
                      )
                    }
                    onClick={() => {
                      choose(d);
                      show("day");
                    }}
                  >
                    {n ? (
                      <span className={"pile p" + Math.min(n, 3)}>
                        {items
                          .slice(0, 3)
                          .reverse()
                          .map((b) => (
                            <Logo key={b.id} b={b} />
                          ))}
                        <b className="num">{num}</b>
                        {n > 1 && <b className="counter">{n}</b>}
                        {items.some((b) => activeTrial(b, d)) && (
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
              onChange={heat}
            />
          </div>
          <section className="upcoming">
            <div className="row">
              <h2>{t("Upcoming", "即将扣款")}</h2>
              <button className="sort" onClick={() => sort(!byPrice)}>
                {byPrice ? t("By price", "按金额") : t("By date", "按日期")}
                <ChevronDown size={14} />
              </button>
            </div>
            {!due.length && (
              <div className="blank">
                <b>
                  {bills.length
                    ? t("You're all caught up", "暂无待付账单")
                    : t("No bills yet", "还没有账单")}
                </b>
                <small>
                  {t(
                    "Add a bill to see its next payment here.",
                    "添加第一笔订阅后，这里会显示下次扣款。",
                  )}
                </small>
                <button className="solid" onClick={() => open()}>
                  {t("Add bill", "添加账单")}
                </button>
              </div>
            )}
            {(byPrice
              ? [...due].sort((a, b) =>
                  converted(b, config).cmp(converted(a, config)),
                )
              : due
            ).map((b) => (
              <div key={b.id + ":" + iso(b.date)} className="row entry">
                <button onClick={() => open(bills.find((x) => x.id === b.id))}>
                  <Logo b={b} />
                  <span>
                    {b.name}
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
                      {dayName(b.date)}
                    </small>
                  </span>
                  <b>
                    {display(b.price, b.currency)}
                    {b.currency !== config.base && (
                      <small>≈ {money(total([b]))}</small>
                    )}
                  </b>
                </button>
                <button
                  className="paid"
                  onClick={(e) => {
                    const row = e.currentTarget.parentElement!;
                    const siblings = Array.from(
                      row.parentElement!.querySelectorAll<HTMLElement>(
                        ".entry",
                      ),
                    );
                    const index = siblings.indexOf(row);
                    if (
                      !matchMedia("(prefers-reduced-motion:reduce)").matches
                    ) {
                      const clone = row.cloneNode(true) as HTMLElement;
                      clone.inert = true;
                      clone.style.cssText =
                        "position:absolute;left:" +
                        row.offsetLeft +
                        "px;top:" +
                        row.offsetTop +
                        "px;width:" +
                        row.offsetWidth +
                        "px";
                      row.parentElement!.appendChild(clone);
                      clone.animate([{ opacity: 1 }, { opacity: 0 }], {
                        duration: 140,
                      }).onfinish = () => clone.remove();
                      for (const next of siblings.slice(index + 1))
                        next.animate(
                          [
                            {
                              transform:
                                "translateY(" + row.offsetHeight + "px)",
                            },
                            { transform: "none" },
                          ],
                          { duration: 200, easing: "ease-out" },
                        );
                    }
                    commit(
                      bills.map((x) =>
                        x.id === b.id ? mark(x, b.date, config) : x,
                      ),

                      t("Marked as paid", "已标记为已支付"),
                    );
                  }}
                >
                  {t("Paid", "已支付")}
                </button>
              </div>
            ))}
          </section>
        </>
      ) : (
        <section key={page} className="appPage">
          <PageTitle {...{ page, t }} />
          <div className="settingsBody">
            {page === "me" && (
              <Menu
                {...{ t, cloud, zh }}
                count={bills.filter((x) => !x.archived).length}
                base={config.base}
              />
            )}
            {page === "guide" && (
              <Welcome
                {...{ t, zh, setZh, persist, Logo }}
                guide
                bills={demo()}
              />
            )}
            {["account", "devices", "versions", "security"].includes(page) && (
              <Account {...{ page, goTo, t, cloud, bills, commit }} />
            )}
            {["alerts", "notifications"].includes(page) && (
              <Alerts
                {...{ page, goTo, t, cloud, zh, bills, Logo, open }}
                reload={() => redraw((x) => x + 1)}
              />
            )}
            {page === "preferences" && (
              <div className="stacked paper">
                {" "}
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
                <details>
                  <summary>{t("More colors", "更多配色")}</summary>
                  <div className="extras">
                    {["Aurora", "Mint"].map((x, i) => (
                      <button
                        key={x}
                        aria-pressed={theme === x}
                        onClick={() => setTheme(x)}
                      >
                        <span />
                        {t(x, ["极光", "薄荷"][i])}
                        {theme === x && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                </details>
              </div>
            )}
            {page === "about" && (
              <div className="brandPage">
                <img src="/bills.svg" width="70" alt="" />
                <h2>三块订阅</h2>
                <small>Bill Calendar · v4.0</small>
              </div>
            )}
            {page === "stats" && !bills.length ? (
              <div className="blank">
                <CalendarDays />
                <b>{t("No spending to forecast", "暂时没有可统计的账单")}</b>
                <button className="solid" onClick={() => open()}>
                  {t("Add bill", "添加账单")}
                </button>
              </div>
            ) : (
              [
                "stats",
                "history",
                "payments",
                "rates",
                "data",
                "about",
              ].includes(page) && (
                <Tools
                  {...{
                    ...exchange,
                    page,
                    t,
                    bills,
                    commit,
                    open,
                    zh,
                    theme,
                    Logo,
                  }}
                />
              )
            )}
            {page === "data" && <Manage {...{ commit, t }} />}
            {["privacy", "terms"].includes(page) && (
              <Policy {...{ t, page, goTo }} />
            )}
            {page === "feedback" && <Feedback t={t} />}
          </div>
        </section>
      )}
      {!modal && (!newUser || page !== "calendar") && (
        <Dock open={open} page={page} t={t} count={alertCount} />
      )}
      {undo && !modal && (
        <div role="status" className="notice">
          {undo.msg}
          <button
            onClick={() => {
              if (!persist(undo.prev)) return;
              if (undo.fx) exchange.configure(undo.fx);
              setUndo(undefined);
            }}
          >
            <Undo2 size={15} />
            {t("Undo", "撤销")}
          </button>
        </div>
      )}
      {modal && (
        <Panel kind={modal} close={dismiss}>
          <div className="row heading">
            <Button
              aria-label={t("Close", "关闭")}
              className="roundGlass"
              onClick={dismiss}
            >
              <X />
            </Button>
            <h2 id="panel-title">{title}</h2>
            {modal === "edit" && (
              <Button
                aria-label={
                  bill
                    ? t("Save changes", "保存修改")
                    : t("Add bill", "添加账单")
                }
                material="tinted"
                className="roundGlass saveGlass"
                onClick={() =>
                  document
                    .querySelector<HTMLFormElement>("#billForm")
                    ?.requestSubmit()
                }
              >
                <Check />
              </Button>
            )}
          </div>
          {modal === "day" &&
            (details.length ? (
              details.map((b) => (
                <div key={b.id} className="entry">
                  <button
                    onClick={() =>
                      b.archived
                        ? (history.replaceState(
                            { ...history.state, sheet: false },
                            "",
                          ),
                          show(""),
                          goTo("payments"))
                        : open(bills.find((v) => v.id === b.id))
                    }
                  >
                    <Logo b={b} />
                    {b.name}
                    {activeTrial(b, date) && (
                      <span className="tag">{t("Trial", "试用")}</span>
                    )}
                    <b>
                      {display(b.price, b.currency)}
                      {b.settled && <small>{t("Paid", "已支付")}</small>}
                    </b>
                  </button>
                </div>
              ))
            ) : (
              <p>{t("No bills on this day.", "当天没有账单。")}</p>
            ))}
          {modal === "edit" && (
            <Editor
              dirty={dirty}
              initial={bill}
              base={config.base}
              onSave={(b: Bill) =>
                commit(
                  bill
                    ? bills.map((x) => (x.id === bill.id ? b : x))
                    : [...bills, b],
                  t("Bill saved", "账单已保存"),
                )
              }
              onDelete={() => remove(bill!, t("Bill deleted", "已删除账单"))}
              commit={commit}
            />
          )}
        </Panel>
      )}
    </main>
  );
}
function Manage({ t, commit }: any) {
  return (
    <div className="manage row">
      {[t("Reset demo data", "重置演示数据"), t("Clear all", "清空全部")].map(
        (x, i) => (
          <button
            type="button"
            key={i}
            onClick={() => {
              if (confirm(x + "?")) commit(i ? [] : demo(), x);
            }}
          >
            {x}
          </button>
        ),
      )}
    </div>
  );
}
function nextEditable(b: Bill) {
  const first = dueList([b]).find((x) => !x.overdue);
  return iso(first?.date ?? nextFrom(b) ?? local(b.nextDate));
}
function Editor({ dirty, initial, onSave, onDelete, commit, base }: any) {
  const t = useText();
  const [deleting, ask] = state(false);
  const [b, set] = state<Bill>(() =>
    initial
      ? {
          ...initial,
          nextDate: nextEditable(initial),
        }
      : {
          name: "",
          price: "",
          id: Date.now(),
          icon: "custom",
          currency: base,
          payments: [],
          interval: 1,
          color: "#567aff",
          nextDate: iso(today),
          billingDay: today.getDate(),
          category: "Subscription",
          frequency: "Monthly",
          remindBeforeDays: 3,
          notes: "",
          isTrial: false,
        },
  );
  const [quick, Q] = state(""),
    [speech, status] = state("");
  const rec = React.useRef<any>(null);
  useEffect(() => () => rec.current?.abort(), []);
  const baseline = React.useRef(JSON.stringify(b));
  dirty.current = !!quick || JSON.stringify(b) !== baseline.current;
  const patch = (p: any) => set((v) => ({ ...v, ...p }));
  function preset(name: string) {
    const [icon, price, color] = brands[name];
    return {
      image: undefined,
      icon,
      price: name === "Custom" || b.currency !== "USD" ? b.price : price,
      color,
      name:
        name === "Custom" ? "" : name === "YouTube" ? "YouTube Premium" : name,
    };
  }
  function parse(raw: string) {
    Q(raw);
    let s = raw.trim().replace(/[.。]$/, "");
    const d =
      s.match(/(?:每月\s*|on\s+(?:the\s+)?)(\d{1,2})(?:st|nd|rd|th|号|日)?/i) ||
      s.match(/(\d{1,2})(?:st|nd|rd|th|号|日)/);
    const n = Number(d?.[1]),
      v: any = {};
    if (d && n > 0 && n < 32) {
      s = s.replace(d[0], "").trim();
      v.billingDay = n;
      v.nextDate = iso(nextDay(n));
    }
    const amount = s.match(
      /(?:[$¥￥]\s*|\s+)(\d+(?:\.\d{1,2})?)\s*(?:美元|元)?$/,
    );
    const name = (amount ? s.slice(0, amount.index) : s).trim();
    const found = Object.keys(brands).find(
      (x) => x.toLowerCase() === name.toLowerCase(),
    );
    if (found) Object.assign(v, preset(found));
    else if (name) {
      v.name = name;
      v.icon = "custom";
      Object.assign(v, identify(name) || {});
    }
    if (amount) v.price = amount[1];
    if (/[$]|美元/.test(raw)) v.currency = "USD";
    else if (/[¥￥]|人民币|元/.test(raw)) v.currency = "CNY";
    patch(v);
  }
  function dictate() {
    const w = window as any,
      Speech = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Speech)
      return status(
        t(
          "Dictation is unavailable in this browser.",
          "此浏览器不支持语音输入。",
        ),
      );
    if (rec.current) {
      rec.current.stop();
      return;
    }
    const r = (rec.current = new Speech());
    r.lang = t("en-US", "zh-CN");
    r.onresult = (e: any) => parse(e.results[0][0].transcript);
    r.onerror = () =>
      status(t("Check microphone access.", "请检查麦克风权限。"));
    r.onend = () => {
      rec.current = null;
      status((msg) => (msg === t("Listening…", "正在听…") ? "" : msg));
    };
    status(t("Listening…", "正在听…"));
    r.start();
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !b.name.trim() ||
      b.name.length > 100 ||
      !Number.isFinite(Number(b.price))
    )
      return;
    let v = { ...b, name: b.name.trim(), price: Number(b.price) };
    if (
      initial &&
      b.nextDate === nextEditable(initial) &&
      b.billingDay === initial.billingDay &&
      b.frequency === initial.frequency &&
      b.interval === initial.interval &&
      !(initial.paused && !b.paused) &&
      !(b.isTrial && !initial.isTrial)
    )
      v.nextDate = initial.nextDate;
    else {
      delete v.demo;
    }
    onSave(v);
  }
  return (
    <form id="billForm" onSubmit={submit}>
      <div className="quickBox">
        <label>
          {t("Quick add", "快速添加")}
          <span className="row">
            <input
              maxLength={100}
              value={quick}
              onChange={(e) => parse(e.target.value)}
              placeholder={t(
                "Netflix $15.99 on the 28th",
                "每月28号 Netflix 15.99美元",
              )}
            />
            <button
              type="button"
              aria-label={t("Dictate", "语音输入")}
              onClick={dictate}
            >
              <Mic size={19} />
            </button>
          </span>
        </label>
        <small>
          {speech ||
            t(
              "Paste or say it like: Netflix 15.99 on the 28th. We'll fill the fields below.",
              "粘贴或说出「每月28号 Netflix 15.99美元」，自动填写下方信息。",
            )}
        </small>
      </div>
      <div className="heroInput">
        <button
          type="button"
          aria-label={t("Edit icon", "编辑图标")}
          onClick={() => {
            const d = document.querySelector<HTMLDetailsElement>(".artPicker")!;
            d.open = !d.open;
          }}
        >
          <Logo b={b} />
        </button>
        <label>
          <span className="sr-only">{t("Name", "名称")}</span>
          <input
            placeholder={t("Service name", "服务名称")}
            required
            maxLength={100}
            pattern=".*\S.*"
            value={b.name}
            onChange={(e) => {
              const name = e.target.value;
              patch({ ...identify(name), name });
            }}
          />
        </label>
        <div className="pair">
          <label>
            <span className="sr-only">{t("Price", "金额")}</span>
            <input
              type="number"
              placeholder="0.00"
              inputMode="decimal"
              required
              min="0"
              max="999999999"
              step={places(b.currency) ? ".01" : "1"}
              value={b.price}
              onChange={(e) => patch({ price: e.target.value })}
            />
          </label>
          <label>
            <span className="sr-only">{t("Currency", "原始货币")}</span>
            <Currency
              compact
              value={b.currency}
              set={(currency: string) => patch({ currency })}
              t={t}
            />
          </label>
        </div>
      </div>
      <details className="artPicker formGroup">
        <summary>
          {t("Pick an icon", "选择图标")}
          <ChevronDown size={16} />
        </summary>
        <div className="icons">
          {Object.keys(brands).map((n) => (
            <button
              type="button"
              key={n}
              aria-label={n}
              title={n}
              aria-pressed={b.icon === brands[n][0]}
              onClick={() => patch(preset(n))}
            >
              <Logo b={{ ...preset(n), name: "+" }} />
            </button>
          ))}
        </div>
        <Library {...{ b, patch, t, Logo }} />
        <label>
          {t("Color", "颜色")}
          <div className="row">
            <input
              type="color"
              value={b.color}
              onChange={(e) => patch({ color: e.target.value })}
            />
            <input
              aria-label="Hex"
              onInvalid={(e) => {
                e.currentTarget.closest("details")!.open = true;
              }}
              pattern="#[0-9a-fA-F]{6}"
              required
              value={b.color}
              onChange={(e) => patch({ color: e.target.value })}
            />
          </div>
        </label>
      </details>
      <div className="formGroup timing">
        <div className="pair">
          <label>
            {t("Billing day", "账单日")}
            <select
              value={b.billingDay}
              onChange={(e) =>
                patch({
                  billingDay: +e.target.value,
                  nextDate: iso(nextDay(+e.target.value)),
                })
              }
            >
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>

          <label>
            {t("Next bill date", "下次扣款日期")}
            <input
              type="date"
              required
              value={b.nextDate}
              min="1900-01-01"
              max="2199-12-31"
              onChange={(e) =>
                patch({
                  nextDate: e.target.value,
                  billingDay: local(e.target.value).getDate() || 1,
                })
              }
            />
          </label>
        </div>
        <label>
          {t("Frequency", "频率")}
          <select
            value={b.frequency}
            onChange={(e) => patch({ frequency: e.target.value })}
          >
            {frequencies.map((x, i) => (
              <option key={x} value={x}>
                {t(
                  x,
                  [
                    "每月",
                    "每年",
                    "每周",
                    "每两周",
                    "每季度",
                    "每半年",
                    "一次性",
                    "自定义",
                  ][i],
                )}
              </option>
            ))}
          </select>
        </label>
        {b.frequency === "Custom" && (
          <label>
            {t("Interval in days", "每隔多少天")}
            <input
              type="number"
              required
              min="1"
              max="3650"
              step="1"
              value={b.interval ?? ""}
              onChange={(e) =>
                patch({
                  interval: e.target.value ? Number(e.target.value) : undefined,
                })
              }
            />
          </label>
        )}
        <b>{t("Category", "分类")}</b>
        <PlainGroup
          label={t("Category", "分类")}
          items={["Subscription", "Bill", "Utility"]}
          labels={[
            t("Subscription", "订阅"),
            t("Bill", "账单"),
            t("Utility", "公共事业"),
          ]}
          value={b.category}
          set={(category: string) => patch({ category })}
        />
      </div>
      <div className="formGroup extrasGroup">
        <Switch
          label={t("This is a free trial", "免费试用")}
          checked={b.isTrial}
          onChange={(isTrial) => patch({ isTrial })}
          size="sm"
        />
        <label>
          {t("Remind me", "提醒时间")}
          <select
            value={b.remindBeforeDays}
            onChange={(e) => patch({ remindBeforeDays: +e.target.value })}
          >
            {[0, 1, 2, 3, 5, 7, 14, 30].map((n) => (
              <option value={n} key={n}>
                {n
                  ? t(
                      n + (n === 1 ? " day" : " days") + " before",
                      "提前 " + n + " 天",
                    )
                  : t("On the day", "当天")}
              </option>
            ))}
          </select>
        </label>
        {initial && (
          <>
            {" "}
            <label className="tick">
              <input
                type="checkbox"
                checked={!!b.paused}
                onChange={(e) => {
                  const paused = e.target.checked;
                  const next = nextFrom({ ...b, paused });
                  patch({ paused, ...(next ? { nextDate: iso(next) } : {}) });
                }}
              />
              {t("Pause this bill", "暂停此账单")}
            </label>
          </>
        )}
      </div>
      <div className="formGroup notesGroup">
        {" "}
        <label>
          {t("Notes", "备注")}
          <textarea
            maxLength={10000}
            value={b.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder={t(
              "Account, plan, or anything else",
              "账户、套餐或其他信息",
            )}
          />
        </label>
      </div>
      <div className="actions">
        {initial && (
          <button
            type="button"
            className="delete"
            onClick={() => ask(!deleting)}
          >
            {deleting ? t("Cancel", "取消") : t("Delete", "删除")}
          </button>
        )}
      </div>
      {deleting && (
        <div
          className="confirm"
          ref={(el) => {
            el?.scrollIntoView({ block: "nearest" });
          }}
        >
          <GlassSlideToConfirm
            size="sm"
            hint={false}
            shimmer={false}
            fillClassName="bg-red-500 text-white"
            onConfirm={onDelete}
          >
            {t("Slide to delete", "滑动以删除")}
          </GlassSlideToConfirm>
        </div>
      )}
    </form>
  );
}
class AppBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const zh = navigator.language.startsWith("zh");
    return (
      <main>
        <div className="blank">
          <img src="/bills.svg" width="44" alt="三块订阅" />
          <b>{zh ? "页面加载失败" : "Unable to load this page"}</b>
          <small>
            {zh
              ? "请重新加载，切勿清除浏览器存储。"
              : "Reload without clearing browser data."}
          </small>
          <button className="solid" onClick={() => location.reload()}>
            {zh ? "重试" : "Retry"}
          </button>
        </div>
      </main>
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <AppBoundary>
    <App />
  </AppBoundary>,
);
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  (window as any).installEvent = e;
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((r) =>
      window.addEventListener("online", () => r.update().catch(() => {})),
    )
    .catch(() => {});
}
