import { Columns } from "./ui";
import React, { useState, useEffect } from "react";
import {
  CalendarDays,
  ChartNoAxesColumn,
  Bell,
  UserRound,
  ChevronRight,
  ArrowDownUp,
  History,
  Database,
  Palette,
  ShieldCheck,
  FileText,
  MessageCircle,
  Info,
  Cloud,
  LockKeyhole,
  Check,
  WifiOff,
  RefreshCw,
  Globe2,
  ChevronLeft,
  Plus,
  BookOpen,
} from "lucide-react";
import { Settings, Receipt, Smartphone } from "lucide-react";
import { GlassButton } from "./components/liquid-glass/glass-button";
import { GlassTabBar } from "./components/liquid-glass/glass-tab-bar";
import { api, profileKey } from "./cloud";
const labels: any = {
  calendar: [CalendarDays, "Calendar", "日历"],
  stats: [ChartNoAxesColumn, "Spending", "统计"],
  alerts: [Bell, "Reminders", "提醒"],
  me: [UserRound, "Profile", "我的"],
  ai: [Globe2, "AI provider", "AI 服务配置"],
  account: [Cloud, "Account & sync", "账户与同步"],
  history: [Receipt, "All bills", "全部账单"],
  payments: [History, "Payment history", "付款历史"],
  notifications: [Bell, "Reminder settings", "提醒设置"],
  devices: [Smartphone, "Devices", "登录设备"],
  versions: [History, "Version history", "历史版本"],
  security: [LockKeyhole, "Account security", "账号安全"],
  rates: [ArrowDownUp, "Currency & rates", "货币与汇率"],
  preferences: [Palette, "Language & appearance", "语言与外观"],
  data: [Database, "Data & backups", "数据与备份"],
  about: [Info, "About", "关于三块订阅"],
  privacy: [ShieldCheck, "Privacy policy", "隐私政策"],
  terms: [FileText, "User agreement", "用户协议"],
  feedback: [MessageCircle, "Feedback", "联系反馈"],
  guide: [BookOpen, "Getting started", "使用指南"],
};
const tabs = ["calendar", "stats", "alerts", "me"];
function route() {
  const name = location.hash.slice(2);
  if (
    ["account", "security", "devices", "versions"].includes(name) &&
    profileKey() === "guest"
  )
    return "me";
  return Object.hasOwn(labels, name) ? name : "calendar";
}
export function goTo(key: string) {
  if (route() === key) {
    window.scrollTo(0, 0);
    return;
  }
  history.replaceState({ ...history.state, y: scrollY }, "");
  history.pushState({ from: route(), y: 0 }, "", "/#/" + key);
  dispatchEvent(new Event("screen"));
}
export function useRoute(t: any) {
  const [page, set] = useState(route);
  useEffect(() => {
    history.scrollRestoration = "manual";
    const change = () => {
      set(route());
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("screen", change);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("screen", change);
    };
  }, []);
  React.useLayoutEffect(() => {
    window.scrollTo(0, history.state?.y || 0);
  }, [page]);
  useEffect(() => {
    document.title = "三块订阅 · " + t(labels[page][1], labels[page][2]);
  }, [page, t]);
  return page;
}
export function Dock({ page, t, count, open }: any) {
  const [fold, setFold] = useState(false);
  // Preserve the transition, then remove the hidden surface from intersection checks.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(fold), 350);
    return () => clearTimeout(timer);
  }, [fold]);
  useEffect(() => {
    setFold(false);
    let last = scrollY,
      distance = 0;
    function scroll() {
      const y = Math.max(0, scrollY),
        delta = y - last;
      last = y;
      if (document.querySelector("dialog[open]")) return;
      if (y < 55 || delta < -2) {
        distance = 0;
        setFold(false);
      } else if (delta > 0 && (distance += delta) > 62) {
        setFold(true);
        distance = 0;
      }
    }
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, [page]);
  if (!tabs.includes(page)) return null;
  const Icon = labels[page][0];
  return (
    <nav
      className={"island" + (fold ? " folded" : "")}
      aria-label={t("Main navigation", "主导航")}
    >
      <div className="fullBar" inert={fold} hidden={fold && settled}>
        <GlassTabBar
          surface="hybrid"
          value={page}
          aria-label={t("Sections", "页面")}
          style={{ width: "100%" }}
          onValueChange={goTo}
          items={tabs.map((key) => {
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
                  {key === "alerts" && count > 0 && (
                    <sup>{count > 99 ? "99+" : count}</sup>
                  )}
                </i>
              ),
            };
          })}
        />
      </div>
      <div className="miniBar" inert={!fold} hidden={!fold && !settled}>
        <GlassButton
          aria-label={t("Expand navigation", "展开导航")}
          className="roundGlass"
          onClick={() => setFold(false)}
        >
          <Icon />
        </GlassButton>
      </div>
      <GlassButton
        material="tinted"
        className="roundGlass addFloat"
        aria-label={t("Add bill", "添加账单")}
        onClick={() => open()}
      >
        <Plus />
      </GlassButton>
    </nav>
  );
}
export function PageTitle({ page, t }: any) {
  const [, en, cn] = labels[page];
  const sub = !tabs.includes(page);
  return (
    <div className={"pageTitle" + (sub ? " sub" : "")}>
      {sub && (
        <GlassButton
          className="roundGlass"
          aria-label={t("Back", "返回")}
          onClick={() =>
            history.state?.from
              ? history.back()
              : goTo(
                  page === "notifications"
                    ? "alerts"
                    : ["security", "versions", "devices"].includes(page)
                      ? "account"
                      : "me",
                )
          }
        >
          <ChevronLeft />
        </GlassButton>
      )}
      <h1>{t(en, cn)}</h1>
      {page === "alerts" && (
        <GlassButton
          className="roundGlass"
          aria-label={t("Reminder settings", "提醒设置")}
          onClick={() => goTo("notifications")}
        >
          <Settings />
        </GlassButton>
      )}
    </div>
  );
}
export function Menu({ t, cloud, base, count, zh }: any) {
  const groups = [
    [
      t("Subscriptions", "订阅管理"),
      [
        ["history", count],
        ["payments", ""],
        ["data", ""],
      ],
    ],
    [
      t("Preferences", "偏好设置"),
      [
        ...(cloud.uid ? [["account", cloud.label]] : []),
        ["rates", base],
        ["ai", ""],
        ["preferences", zh ? "简体中文" : "English"],
        ["notifications", ""],
      ],
    ],
    [
      t("Support", "支持与关于"),
      [
        ["guide", ""],
        ["feedback", ""],
        ["privacy", ""],
        ["terms", ""],
        ["about", ""],
      ],
    ],
  ];
  return (
    <Columns
      splitAt={cloud.uid || location.hostname === "subs.3kkk.cn" ? 2 : 1}
    >
      {!cloud.uid && location.hostname === "subs.3kkk.cn" && (
        <button
          className="identity"
          onClick={() => location.assign("https://id.3kkk.cn/login?app=subs")}
        >
          <img width="40" src="/bills.svg" alt="" />
          <div>
            <strong>{t("Sign in to 三块", "登录三块")}</strong>
            <small>{t("Guest · saved locally", "游客数据仅保存在本机")}</small>
          </div>
          <ChevronRight size={17} />
        </button>
      )}
      {cloud.uid && (
        <button
          className="identity"
          data-page="account"
          onClick={() =>
            location.hostname === "subs.3kkk.cn"
              ? location.assign("https://id.3kkk.cn/account?app=subs")
              : goTo("account")
          }
        >
          <span>
            {
              Array.from(
                String(cloud.user?.alias || cloud.user?.handle || ""),
              )[0]
            }
          </span>
          <div>
            <strong>{cloud.user?.alias || cloud.user?.handle}</strong>
            <small>{t("Account center", "账户中心")}</small>
          </div>
          <ChevronRight size={17} />
        </button>
      )}
      {groups.map(([title, group]: any) => (
        <section key={title} className="menuGroup">
          <h2>{title}</h2>
          <div className="menu">
            {group.map(([k, v]: any) => {
              const [Icon, en, cn] = labels[k];
              return (
                <button key={k} data-page={k} onClick={() => goTo(k)}>
                  <Icon size={18} />
                  {t(en, cn)}
                  <small>{v}</small>
                  <ChevronRight size={16} />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </Columns>
  );
}
export function Welcome({ t, setZh, zh, persist, bills, guide, Logo }: any) {
  const [step, next] = useState(0);
  return (
    <section className="start">
      {!guide && (
        <div className="row">
          <b>
            <img width="29" src="/bills.svg" alt="" />
            三块订阅
          </b>
          <button className="minor" onClick={() => setZh(!zh)}>
            <Globe2 size={15} />
            {zh ? "English" : "简体中文"}
          </button>
        </div>
      )}
      <div className={"sample sample" + step} aria-hidden="true">
        {step === 0 ? (
          <div className="sampleCalendar">
            <div>
              {["M", "T", "W", "T", "F", "S", "S"].map((s, i) => (
                <small key={i}>{s}</small>
              ))}
            </div>
            <div>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((n) => (
                <span key={n}>
                  {[2, 5, 10, 12].includes(n) ? (
                    <Logo b={bills[[2, 5, 10, 12].indexOf(n) + 6]} />
                  ) : (
                    n
                  )}
                </span>
              ))}
            </div>
          </div>
        ) : step === 1 ? (
          <Bell size={70} strokeWidth={1.6} />
        ) : (
          <LockKeyhole size={70} strokeWidth={1.6} />
        )}
      </div>
      <div className="steps">
        {[0, 1, 2].map((i) => (
          <button
            key={i}
            aria-label={t("Step ", "第 ") + (i + 1)}
            aria-pressed={i === step}
            onClick={() => next(i)}
          />
        ))}
      </div>
      <h2>
        {
          [
            t("Your bills, at a glance", "每笔订阅，一目了然"),
            t("Ahead of every renewal", "续费之前，提前知道"),
            t("Private by default", "你的账单，保存在本机"),
          ][step]
        }
      </h2>
      <p>
        {
          [
            t(
              "Use + at the bottom right. Tap a date to see charges, or mark a payment as paid.",
              "点右下角 + 添加账单，轻点日期查看当天扣款。付款后标记已支付，剩余金额会自动更新。",
            ),
            t(
              "Set a reminder for each bill. Open Reminders to review today’s list and choose extra alerts.",
              "为每笔账单设置提前提醒天数。在「提醒」中查看今天的事项。",
            ),
            t(
              "Bills stay in this browser. Export a backup before clearing data or switching devices.",
              "账单保存在当前浏览器，清理数据或更换设备前请先导出备份。",
            ),
          ][step]
        }
      </p>
      <button
        className="solid"
        onClick={() =>
          step < 2 ? next(step + 1) : guide ? goTo("calendar") : persist([])
        }
      >
        {step < 2
          ? t("Next", "下一步")
          : guide
            ? t("Go to calendar", "前往日历")
            : t("Start empty", "从空白开始")}
      </button>
      {!guide && (
        <>
          <div className="startOptions">
            {location.hostname === "subs.3kkk.cn" && (
              <button
                className="loginLink"
                onClick={() =>
                  location.assign("https://id.3kkk.cn/login?app=subs")
                }
              >
                {t("Sign in", "登录三块")}
              </button>
            )}
            <button onClick={() => persist(bills)}>
              {t("Keep demo", "保留演示")}
            </button>
            {step < 2 && (
              <button onClick={() => persist([])}>
                {t("Start empty", "从空白开始")}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
export function Status({ cloud, t, page }: any) {
  const [online, set] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => set(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const { uid, status, label } = cloud;
  if (
    online &&
    (!uid ||
      (["synced", "checking", "pending"].includes(status) &&
        page !== "account"))
  )
    return null;
  const busy = ["checking", "pending"].includes(status),
    problem = [
      "conflict",
      "expired",
      "storage",
      "tooLarge",
      "invalid",
    ].includes(status);
  return (
    <div className="stateLine" role="status">
      {!online ? (
        <WifiOff size={16} />
      ) : busy ? (
        <RefreshCw className="spin" size={16} />
      ) : (
        <Cloud size={16} />
      )}
      <span>
        {!online
          ? t("Offline · saved on this device", "网络已断开 · 数据保存在本机")
          : label}
      </span>
      {online &&
        uid &&
        !busy &&
        status !== "synced" &&
        (!problem || page !== "account") && (
          <button onClick={() => (problem ? goTo("account") : cloud.sync())}>
            {problem ? t("Review", "查看") : t("Retry", "重试")}
          </button>
        )}
    </div>
  );
}
export function Feedback({ t }: any) {
  const [body, edit] = useState(""),
    [contact, address] = useState(""),
    [state, set] = useState(""),
    [id, renew] = useState(() => crypto.randomUUID());
  const [category, categoryTo] = useState("问题反馈");
  async function submit(e: any) {
    e.preventDefault();
    if (!body.trim() || state === "busy") return;
    set("busy");
    try {
      await api("feedback", { body, contact, id, category });
      set("done");
    } catch (err: any) {
      set(err.message === "slowDown" ? "slow" : "error");
    }
  }
  if (state === "done")
    return (
      <div className="blank" role="status">
        <Check />
        <b>{t("Feedback received", "已收到你的反馈")}</b>
        <small>
          {t("Reference", "反馈编号")} · {id.slice(0, 8)}
        </small>
        <button
          className="minor"
          onClick={() => {
            edit("");
            address("");
            renew(crypto.randomUUID());
            set("");
          }}
        >
          {t("Send another", "继续反馈")}
        </button>
      </div>
    );
  return (
    <form className="tool stacked" onSubmit={submit}>
      <label>
        {t("Topic", "反馈类型")}
        <select value={category} onChange={(e) => categoryTo(e.target.value)}>
          {["问题反馈", "功能建议", "其他意见"].map((c, i) => (
            <option key={c} value={c}>
              {t(["Issue", "Suggestion", "Other"][i], c)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("How can we help?", "遇到了什么问题？")}
        <textarea
          required
          rows={6}
          maxLength={1500}
          value={body}
          onChange={(e) => edit(e.target.value)}
          placeholder={t(
            "What happened? What did you expect?",
            "描述操作步骤和期望结果，也欢迎功能建议。",
          )}
        />
      </label>
      <label>
        {t("Email for replies (optional)", "联系邮箱（选填）")}
        <input
          type="email"
          maxLength={180}
          value={contact}
          onChange={(e) => address(e.target.value)}
        />
      </label>
      <small>
        {t(
          "Sent to wzuu2026@gmail.com. Avoid sensitive data. You can attach screenshots in your email app.",
          "发送至 wzuu2026@gmail.com。请勿填写敏感信息。附图请使用邮件应用。",
        )}
      </small>
      <a
        href={
          "mailto:wzuu2026@gmail.com?subject=" +
          encodeURIComponent("三块订阅 · " + category) +
          "&body=" +
          encodeURIComponent(body)
        }
      >
        {t("Open email app", "打开邮件应用发送附件")} ↗
      </a>
      {["slow", "error"].includes(state) && (
        <small role="alert">
          {state === "slow"
            ? t(
                "Too many submissions. Try later.",
                "提交过于频繁，请稍后重试。",
              )
            : t(
                "Could not send. Check your connection.",
                "发送失败，请检查网络后重试。",
              )}
        </small>
      )}
      <button className="solid" disabled={state === "busy" || !body.trim()}>
        {state === "busy"
          ? t("Sending…", "发送中…")
          : state
            ? t("Retry", "重试")
            : t("Send feedback", "提交反馈")}
      </button>
    </form>
  );
}
