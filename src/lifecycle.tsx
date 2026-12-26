import { Columns } from "./ui";
import { BillRow } from "./ui";
import React, { useState } from "react";
import { iso, today, local } from "./model";
import { mark, plusDays, display, dueList, aggregate } from "./engine";
import { exportBundle, seriesInfo, planEvents } from "./calendar";
import { effectiveTime } from "./events";
import { ChevronRight, CalendarPlus, ExternalLink } from "lucide-react";
import { full } from "./Focus";
const amount = (b: any) => display(b.price, b.currency);
export function Center({
  rows,
  bills,
  t,
  view,
  prefs,
  config,
  exportAll,
}: any) {
  const [filter, set] = useState(0);
  const completed =
    filter !== 2
      ? []
      : bills
          .flatMap((b: any) =>
            b.payments.map((p: any) => ({
              b,
              key: p.due,
              paid: p,
              done: true,
            })),
          )
          .sort((a: any, b: any) => b.paid.paidAt.localeCompare(a.paid.paidAt));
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
    <Columns
      splitAt={
        1 +
        Math.max(
          1,
          Math.ceil(groups.filter(([, rows]: any) => rows.length).length / 2),
        )
      }
    >
      <div className="plain">
        {[
          t("All", "全部"),
          t("Action needed", "待处理"),
          t("Handled", "已处理"),
        ].map((s, i) => (
          <button key={i} aria-pressed={filter === i} onClick={() => set(i)}>
            {s}
          </button>
        ))}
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
                  <React.Fragment key={x.b.id + x.key}>
                    {onDay.length > 1 && x === onDay[0] && (
                      <small className="digest">
                        <span>
                          {x.key.slice(5)} · {onDay.length}{" "}
                          {t("charges", "笔扣款")}
                        </span>
                        <b>{chargeTotal(onDay)}</b>
                      </small>
                    )}
                    <BillRow
                      className="alertItem eventLine"
                      disabled={x.b.archived}
                      onClick={() => view(x.b, x.key)}
                      b={x.b}
                      name={x.paid?.name || x.b.name}
                      detail={
                        <>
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
                        </>
                      }
                      amount={
                        x.paid
                          ? amount(x.paid)
                          : x.type === "end"
                            ? ""
                            : amount(x.b)
                      }
                    >
                      <ChevronRight size={14} />
                    </BillRow>
                  </React.Fragment>
                );
              })}
            </div>
          </section>
        ) : null,
      )}
      <button className="minor exportAll" onClick={exportAll}>
        <CalendarPlus size={16} />
        {t("Export next 12 months (.ics)", "导出未来 12 个月提醒 (.ics)")}
      </button>
      <small className="caption">
        {t(
          "Import into your calendar for reminders when the app is closed. Exports do not sync automatically.",
          "关闭应用后如需提醒，请导入系统日历。导出的事件不会自动同步。",
        )}
      </small>
    </Columns>
  );
}
export function PolicyInputs({ policy: p, set, t, time, clock }: any) {
  const toggle = (key: string, n: number) =>
    set({
      ...p,
      [key]: p[key].includes(n)
        ? p[key].filter((i: number) => i !== n)
        : [...p[key], n],
    });
  return (
    <div className="policy45 stacked">
      {["enabled", "merge"].map((k, i) => (
        <label className="tick" key={k}>
          <input
            type="checkbox"
            checked={p[k]}
            onChange={() => set({ ...p, [k]: !p[k] })}
          />
          {i
            ? t("Group daily charges", "合并同日普通扣款摘要")
            : t("App reminders", "应用内提醒")}
        </label>
      ))}
      <label>
        {t("Calendar / daily reminder time", "日历与每日提醒时间")}
        <input
          type="time"
          value={time}
          onChange={(e) => clock(e.target.value)}
        />
      </label>
      <div className="pair">
        {["quietStart", "quietEnd"].map((k, i) => (
          <label key={k}>
            {i ? t("Quiet until", "勿扰结束") : t("Quiet from", "勿扰开始")}
            <input
              type="time"
              value={p[k]}
              onChange={(e) => set({ ...p, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <small>
        {t("Same-day reminder time · ", "当天实际提醒时间 · ")}
        {effectiveTime(time, p)}{" "}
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
          value={p.large}
          onChange={(e) =>
            set({ ...p, large: Math.max(0, Number(e.target.value)) })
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
                key={n}
                aria-pressed={p[key].includes(n)}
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
    </div>
  );
}
export function RecordView({
  b,
  k,
  t,
  zh,
  Logo,
  open,
  manage,
  updateOne,
  prefs,
  config,
  saveSeries,
}: any) {
  const original = dueList([b])[0],
    date = k || (original && iso(original.date)) || b.nextDate;
  const paid = b.payments.find((p: any) => p.due === date);
  const end = b.renewal === "end",
    manual = b.renewal === "manual",
    expired = end && b.nextDate < iso(today);
  const active = !b.paused && !b.canceled && !b.archived;
  const [until, change] = useState(
      original && !original.overdue ? iso(original.date) : iso(today),
    ),
    [stopping, stop] = useState(false);
  const save = (v: any, msg: string) => updateOne(b.id, v, msg);
  const decide = (value: string) =>
    save(
      { decisions: { ...b.decisions, [date]: value } },
      value === "skip"
        ? t("Dismissed", "已忽略本次")
        : t("Snoozed", "已推迟提醒"),
    );
  const groups = planEvents(b, prefs);
  const stale =
    b.series && seriesInfo(b, groups, prefs).signature !== b.series.signature;
  return (
    <div className="record45 stacked">
      <div className="row">
        <Logo b={b} />
        <strong>{b.name}</strong>
        <b>{!end && amount(b)}</b>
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
      <div className="pair">
        <button className="minor" onClick={() => open(b)}>
          {t("Edit bill", "编辑账单")}
        </button>
        {b.isTrial ? (
          <button className="solid" onClick={() => manage(b)}>
            {t("Manage trial", "管理试用")}
          </button>
        ) : active && !paid && !end && original ? (
          <button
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
        ) : null}
      </div>
      {active && !expired && !paid && (
        <>
          {b.decisions?.[date] ? (
            <button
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
            <div className="pair">
              <button
                className="minor"
                onClick={() => decide(iso(plusDays(today, 1)))}
              >
                {t("Tomorrow", "明天提醒")}
              </button>
              <button className="minor" onClick={() => decide("skip")}>
                {t("Dismiss once", "忽略本次")}
              </button>
            </div>
          )}
          <button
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
        <button className="minor" onClick={() => stop(!stopping)}>
          {manual
            ? t("Do not renew", "到期不续费")
            : t("Auto-renewal turned off", "已关闭自动续费")}
        </button>
      )}
      {stopping && (
        <div className="stacked">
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
        <button className="minor" onClick={() => open(b)}>
          {t("Edit to resume tracking", "修改续费方式以恢复跟踪")}
        </button>
      )}
      {groups.length > 0 && (
        <>
          <button
            className="minor"
            onClick={() => exportBundle([b], prefs, zh, saveSeries)}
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
                className="minor"
                onClick={() =>
                  updateOne(b.id, {
                    series: { ...b.series, status: "confirmed" },
                  })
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
            <b>{amount(c)}</b>
          </div>
        ))}
      {b.payments.length > 0 && <b>{t("Payments", "历史付款")}</b>}
      {b.payments
        .slice()
        .reverse()
        .map((p: any) => (
          <div className="row" key={p.due}>
            {p.paidAt}
            <b>{amount(p)}</b>
          </div>
        ))}
    </div>
  );
}
