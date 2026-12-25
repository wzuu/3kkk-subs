import React, { useEffect, useState } from "react";
import { display } from "./engine";
import { CalendarActions } from "./trials";
import { eventName } from "./events";
import { ChevronLeft, ChevronRight } from "lucide-react";
const amount = (b: any) => display(b.price, b.currency);
const when = (x: any, t: any) =>
  x.days < 0
    ? t("Past due", "已过期")
    : x.days === 0
      ? t("Today", "今天")
      : x.days === 1
        ? t("Tomorrow", "明天")
        : t("In " + x.days + " days", x.days + " 天后");
export const full = (x: any, t: any) =>
  x.type === "trial"
    ? x.b.renewal === "end"
      ? t("Trial ends without renewal", "试用到期，不再续费")
      : x.b.renewal === "manual"
        ? t("Trial ends · renew manually", "试用结束，需手动续费")
        : t("Trial ends · automatic renewal", "试用结束，将自动续费")
    : eventName(x, t);
export function Focus({
  prefs,
  rows,
  t,
  zh,
  Logo,
  manage,
  view,
  goTo,
  updateOne,
  snooze,
}: any) {
  const [index, move] = useState(0);
  const start = React.useRef(0);
  const enabled = prefs.policy?.enabled !== false;
  const list = enabled
    ? rows
        .filter((r: any) => r.pending)
        .sort((a: any, b: any) => a.priority - b.priority || a.days - b.days)
    : [];
  if (enabled && !list.length) {
    const trial = rows.find(
      (x: any) => x.type === "trial" && !x.done && !x.sleeping && x.days <= 7,
    );
    if (trial) list.push(trial);
  }
  const keys = list.map((row: any) => row.b.id + ":" + row.key).join("|");
  useEffect(() => {
    move(0);
  }, [keys]);
  if (!enabled || !list.length) return null;
  const i = index % list.length,
    x = list[i],
    b = x.b;
  const shift = (n: number) => move((i + n + list.length) % list.length);
  return (
    <section
      className={"trial focus " + x.type}
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current;
        if (Math.abs(dx) > 60) shift(dx < 0 ? 1 : -1);
      }}
    >
      <div className="intro">
        <Logo b={b} />
        <div>
          <h3>{b.name}</h3>
          <p>
            {when(x, t)} · {x.key.slice(5)}
            {b.channel ? " · " + b.channel : ""}
          </p>
          <p>
            {x.type === "trial"
              ? full(x, t)
              : x.type === "end"
                ? t("No future charge", "到期后不再扣款")
                : x.type === "manual"
                  ? t("Renewal estimate", "预计续费")
                  : t("Expected charge", "预计扣款")}{" "}
            {x.type !== "end" && b.renewal !== "end" && <b>{amount(b)}</b>}
          </p>
        </div>
        <span className="tag">
          {x.days < 0 ? t("Review", "待确认") : eventName(x, t)}
        </span>
      </div>
      {x.type === "trial" && b.renewal !== "end" && b.renewal !== "manual" ? (
        <CalendarActions
          key={b.id}
          b={b}
          t={t}
          zh={zh}
          save={(v: any) => updateOne(b.id, v)}
          manage={(mode: string) => manage(b, mode)}
        />
      ) : (
        <div className="actions">
          <button className="gold" onClick={() => view(b, x.key)}>
            {t("View details", "查看详情")}
          </button>
          <button onClick={() => snooze(x)}>
            {t("Remind tomorrow", "明天提醒")}
          </button>
        </div>
      )}
      <div className="focusFoot">
        {list.length > 1 && (
          <>
            <button
              aria-label={t("Previous reminder", "上一条提醒")}
              onClick={() => shift(-1)}
            >
              <ChevronLeft size={15} />
            </button>
            {i + 1} / {list.length}
            <button
              aria-label={t("Next reminder", "下一条提醒")}
              onClick={() => shift(1)}
            >
              <ChevronRight size={15} />
            </button>
          </>
        )}
        {x.type === "trial" &&
          b.renewal !== "end" &&
          b.renewal !== "manual" && (
            <button onClick={() => snooze(x)}>
              {t("Tomorrow", "明天提醒")}
            </button>
          )}
        <button onClick={() => goTo("alerts")}>
          {t("All reminders", "全部提醒")} ›
        </button>
      </div>
    </section>
  );
}
