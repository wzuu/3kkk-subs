import { Switch } from "./components/liquid-glass/controls/Switch";
import { BillRow } from "./ui";
import { Focus } from "./Focus";
import { GlassTabs } from "./components/liquid-glass/glass-tabs";
import { PageTitle, goTo } from "./pages";
import React from "react";

import { ChevronLeft, ChevronRight, ChevronDown, Flame } from "lucide-react";
import { iso, start, today } from "./model";
import {
  pendingSubscriptions,
  display,
  dueList,
  atDay,
  mark,
  converted,
  rate,
  trialOn as activeTrial,
} from "./engine";

import { Logo } from "./ui";
function Amount({ value }: { value: string }) {
  const ref = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current!,
      box = el.parentElement!;
    const fit = () => {
      const room =
        box.clientWidth -
        (box.querySelector(".approx")?.clientWidth || 0) -
        (box.children.length > 1 ? 7 : 0);
      if (room < 1) return;
      el.style.transform = "";
      el.style.fontSize = "44px";
      const size = Math.min(
        44,
        (44 * (room - 2)) / Math.max(1, el.getBoundingClientRect().width),
      );
      el.style.fontSize = Math.max(15, Math.floor(size)) + "px";
      el.style.transform =
        el.getBoundingClientRect().width > room
          ? "scaleX(" + room / el.getBoundingClientRect().width + ")"
          : "";
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    document.fonts.ready.then(() => {
      if (el.isConnected) fit();
    });
    return () => ro.disconnect();
  }, [value]);
  return (
    <strong ref={ref} key={value} aria-label={value} className="amount">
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

import type { AppState } from "./useAppState";
export default function CalendarPage({
  bills,
  config,
  money,
  total,
  t,
  zh,
  fmt,
  page,
  rows,
  prefs,
  manage,
  view,
  updateOne,
  snooze,
  choose,
  show,
  open,
  commit,
  month,
  go,
  period,
  change,
  hot,
  heat,
  byPrice,
  sort,
  direction,
  date,
  split,
}: AppState & { split: boolean }) {
  const { due, manual } = React.useMemo(() => {
    const all = dueList(bills);
    return {
      due: all.filter((x) => x.renewal !== "manual"),
      manual: all.filter((x) => x.renewal === "manual"),
    };
  }, [bills]);
  const detail = React.useRef<HTMLElement>(null);
  const selectedItems = split ? atDay(bills, date) : [];
  const annual = period === "Yearly";
  const remaining = React.useMemo(
    () => pendingSubscriptions(bills, annual),
    [bills, annual],
  );
  const sum = total(remaining);
  const dayName = (d: Date) => fmt(d, { month: "short", day: "numeric" });
  const offset = (month.getDay() + 6) % 7;
  const cells =
    Math.ceil((offset + new Date(+start(month, 1) - 1).getDate()) / 7) * 7;

  const grid = React.useMemo(
    () =>
      Array.from({ length: cells }, (_, i) => {
        const d = new Date(
          month.getFullYear(),
          month.getMonth(),
          i - offset + 1,
        );
        return { d, items: atDay(bills, d) };
      }),
    [bills, month, cells, offset],
  );
  return (
    <>
      <div className="calendarLayout">
        <div className="calendarOverview">
          <PageTitle {...{ page, t }} />
          <section className="summary">
            <div className="money">
              {remaining.some((x) => x.currency !== config.base) && (
                <span className="approx">≈</span>
              )}
              <Amount value={money(sum)} />
            </div>
            <p>
              {sum === 0 && bills.length > 0
                ? annual
                  ? t(
                      "No subscriptions due in the next 12 months",
                      "未来 12 个月无订阅待付",
                    )
                  : t(
                      "No subscriptions left to pay this month",
                      "本月已无订阅待付",
                    )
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
              onValueChange={change}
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
                    className="todayLink"
                    onClick={() => {
                      direction.current = 0;
                      go(start(today));
                      choose(today);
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
                      choose(start(month, n));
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
              {grid.map(({ d, items }) => {
                const num = d.getDate(),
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
                    aria-pressed={split ? +date === +d : undefined}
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
                      if (!split) show("day");
                      else if (
                        detail.current &&
                        detail.current.getBoundingClientRect().top < 0
                      )
                        detail.current.scrollIntoView({ block: "start" });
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
        </div>
        <div className="calendarAgenda">
          {split && (
            <section
              ref={detail}
              className="paper selectedDay"
              aria-live="polite"
            >
              <div className="row">
                <h2>
                  {fmt(date, {
                    weekday: "short",
                    month: "long",
                    day: "numeric",
                  })}
                </h2>
                <span>
                  {+date === +today
                    ? t("Today", "今天")
                    : t("Selected day", "所选日期")}
                </span>
              </div>
              {selectedItems.length === 0 ? (
                <p>{t("No bills on this day.", "当天没有账单。")}</p>
              ) : (
                selectedItems.map((b) => (
                  <div className="row entry" key={b.id}>
                    <BillRow
                      b={b}
                      onClick={() =>
                        b.archived
                          ? goTo("payments")
                          : view(
                              bills.find((x) => x.id === b.id)!,
                              iso(date),
                            )
                      }
                      detail={
                        b.settled
                          ? t("Paid", "已支付")
                          : b.expiry
                            ? t("Expires", "到期")
                            : activeTrial(b, date)
                              ? t("Trial", "试用")
                              : t("Upcoming", "待付")
                      }
                      amount={b.expiry ? "—" : display(b.price, b.currency)}
                    />
                  </div>
                ))
              )}
            </section>
          )}
          <Focus
            {...{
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
            }}
          />
          <section className="upcoming">
            <div className="row">
              <h2>{t("Upcoming", "即将扣款")}</h2>
              <button className="sort" onClick={() => sort(!byPrice)}>
                {byPrice ? t("By price", "按金额") : t("By date", "按日期")}
                <ChevronDown size={14} />
              </button>
            </div>
            {!due.length && !manual.length && (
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
                <BillRow
                  b={b}
                  onClick={() => open(bills.find((x) => x.id === b.id))}
                  detail={
                    <>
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
                    </>
                  }
                  amount={display(b.price, b.currency)}
                  estimate={
                    b.currency !== config.base
                      ? "≈ " + money(total([b]))
                      : undefined
                  }
                />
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
            {manual.length > 0 && (
              <>
                <h2 className="manualHeading">
                  {t("Manual renewals", "待手动续费")}
                </h2>
                {manual.map((b) => (
                  <div className="row entry" key={b.id}>
                    <BillRow
                      b={b}
                      onClick={() => view(b, iso(b.date))}
                      detail={iso(b.date)}
                      amount={display(b.price, b.currency)}
                    />
                    <button
                      className="paid"
                      onClick={() => view(b, iso(b.date))}
                    >
                      {t("Review", "处理")}
                    </button>
                  </div>
                ))}
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
