import { ask } from "./decision.js";
import { useRef, useState } from "react";
import { CalendarPlus, ChevronRight, Check } from "lucide-react";
import { calendarStatus, exportInfo, downloadCalendar } from "./calendar";
import { iso, today } from "./model";
import { nextFrom } from "./engine";

export function CalendarActions({ b, t, zh, save, manage }: any) {
  const status = calendarStatus(b);
  const [failed, fail] = useState(false);
  const lock = useRef(false);
  async function download() {
    if (lock.current) return;
    if (
      (b.calendar || b.series) &&
      !(await ask(
        t(
          "Importing again can create duplicates. Check your calendar first. Generate another file?",
          "重复导入可能创建多条提醒。请先检查系统日历，仍要重新生成文件吗？",
        ),
      ))
    )
      return;
    lock.current = true;
    try {
      const info = exportInfo(b);
      downloadCalendar(b, info, zh);
      fail(!save({ calendar: info }));
    } catch {
      fail(true);
    } finally {
      setTimeout(() => {
        lock.current = false;
      }, 1000);
    }
  }
  const confirmImport = () =>
    !lock.current && save({ calendar: { ...b.calendar, status: "confirmed" } });
  return (
    <div className="calendarActions">
      {status !== "none" && (
        <p role="status">
          {status === "exported"
            ? t(
                "File generated. Open the .ics file to import it, then confirm below.",
                "已生成日历文件。请打开 .ics 文件完成导入，再点下方确认。",
              )
            : status === "confirmed"
              ? t("✓ You confirmed calendar import.", "✓ 已确认导入日历")
              : t(
                  "Reminder details changed. Remove the old event before importing again.",
                  "提醒信息已变化，请先删除系统日历中的旧事件，再重新导入。",
                )}
        </p>
      )}
      {failed && (
        <p role="alert">
          {t(
            "Could not complete export. Check your downloads before retrying.",
            "导出未完成，请检查下载记录后重试。",
          )}
        </p>
      )}
      <div className="actions">
        {status === "confirmed" ? (
          <button onClick={() => manage("reminders")}>
            <Check size={15} />
            {t("Manage reminders", "管理提醒")}
          </button>
        ) : status === "exported" ? (
          <button className="gold" onClick={confirmImport}>
            {t("I imported it", "我已导入")}
          </button>
        ) : (
          <button className="gold" onClick={download}>
            <CalendarPlus size={15} />
            {status === "outdated"
              ? t("Update .ics", "更新日历文件")
              : t("Add to Calendar (.ics)", "添加到日历 (.ics)")}
          </button>
        )}
        <button onClick={() => manage("main")}>
          {t("Manage trial", "管理试用")}
        </button>
      </div>
      {status === "exported" && (
        <button className="subtle" onClick={download}>
          {t("Download again", "重新下载日历文件")}
        </button>
      )}
    </div>
  );
}

export function TrialManager({
  b,
  t,
  zh,
  edit,
  commit,
  update,
  remove,
  Logo,
  initialStep = "main",
}: any) {
  const [step, set] = useState(initialStep);
  const lock = useRef(false);
  const [busy, loading] = useState(false);
  const [error, fail] = useState(false);
  const [next, choose] = useState(() =>
    iso(nextFrom({ ...b, paused: false, canceled: false }) || today),
  );
  const state = calendarStatus(b);
  const external = t(
    "Check your calendar and remove any imported event manually.",
    "已导入系统日历的事件请手动删除。",
  );
  const provider = t(
    "This app cannot cancel automatic renewal. Cancel with the provider first.",
    "请先到服务商处取消自动续费。三块订阅无法代你退订或停止实际扣款。",
  );
  function action(fn: () => boolean) {
    if (busy) return;
    loading(true);
    try {
      fn();
    } finally {
      loading(false);
    }
  }
  const row = (title: string, click: () => void) => (
    <button className="row" onClick={click}>
      {title}
      <ChevronRight size={16} />
    </button>
  );
  return (
    <div className="trialManager">
      <div className="trialIdentity">
        <Logo b={b} />
        <strong>{b.name}</strong>
        <small>
          {b.canceled ? t("Marked as canceled", "已标记取消续费") : b.nextDate}
        </small>
      </div>
      {step === "main" && (
        <>
          {b.canceled ? (
            <>
              <p>
                {t(
                  "Forecasts and app reminders are stopped. Check renewal status with your provider.",
                  "已停止后续扣款预测和应用提醒。实际续费状态请向服务商确认。",
                )}
              </p>
              {row(t("Reactivate subscription", "恢复订阅"), () =>
                set("restore"),
              )}
            </>
          ) : (
            <>
              {row(t("Edit trial", "编辑试用信息"), edit)}
              {row(t("Manage reminders", "管理提醒"), () => set("reminders"))}
              {row(t("Convert to a paid subscription", "转为正式订阅"), () =>
                set("convert"),
              )}
              {row(
                t("I canceled with the provider", "我已在服务商取消续费"),
                () => set("cancel"),
              )}
              <p>{provider}</p>
            </>
          )}
          <button className="dangerText" onClick={() => set("delete")}>
            {t("Delete bill record", "删除此账单记录")}
          </button>
        </>
      )}
      {step === "cancel" && (
        <>
          <b>{t("Have you canceled auto-renewal?", "确认已取消自动续费？")}</b>
          <p className="warningText">{provider}</p>
          <p>
            {t(
              "This stops future forecasts and app reminders for this bill. The record and payment history stay in All bills and Payment history.",
              "标记后将移除后续日历扣款和待付金额，停止该账单的应用提醒。记录保留在「全部账单 → 已取消」，历史付款不变。",
            )}
          </p>
          <p>{external}</p>
          <button
            className="solid"
            disabled={busy}
            onClick={() =>
              action(() =>
                commit(
                  {
                    canceled: true,
                    paused: true,
                    isTrial: false,
                    stopped: iso(today),
                  },
                  t("Marked as canceled", "已标记为取消续费"),
                ),
              )
            }
          >
            {t("I canceled · Confirm status", "我已取消，确认标记")}
          </button>
        </>
      )}
      {step === "delete" && (
        <>
          <p>
            {t(
              "Delete this record and remove future charges? Existing payment history is retained. This does not cancel renewal with your provider.",
              "删除该账单并移除后续扣款预测？已有付款历史会保留。此操作不会取消服务商续费。",
            )}
          </p>
          <p>{external}</p>
          <button
            className="delete solid"
            disabled={busy}
            onClick={() => action(remove)}
          >
            {t("Delete record", "确认删除记录")}
          </button>
        </>
      )}
      {step === "convert" && (
        <>
          <p>
            {t(
              "Future charges and app reminders remain. This only updates your records.",
              "将保留后续扣款预测和应用提醒设置。只修改应用内记录，不会发起扣款。",
            )}
          </p>
          <p>{external}</p>
          <button
            className="solid"
            disabled={busy}
            onClick={() =>
              action(() =>
                commit(
                  { isTrial: false, calendar: undefined },
                  t("Converted to paid", "已转为正式订阅"),
                ),
              )
            }
          >
            {t("Confirm conversion", "确认转换")}
          </button>
        </>
      )}
      {step === "restore" && (
        <>
          <p>
            {t(
              "Choose the next charge date. This only restores tracking in this app.",
              "选择下次扣款日期，仅恢复应用内的订阅跟踪。",
            )}
          </p>
          <input
            aria-label={t("Next bill date", "下次扣款日期")}
            type="date"
            value={next}
            min={iso(today)}
            max="2199-12-31"
            onChange={(e) => choose(e.target.value)}
          />
          <button
            className="solid"
            disabled={busy || !next || next < iso(today) || next > "2199-12-31"}
            onClick={() =>
              action(() =>
                commit(
                  {
                    nextDate: next,
                    billingDay: Number(next.slice(-2)),
                    demo: false,
                    stopped: undefined,
                    renewal: "auto",
                    canceled: false,
                    paused: false,
                    isTrial: false,
                    calendar: undefined,
                  },
                  t("Tracking restored", "已恢复订阅跟踪"),
                ),
              )
            }
          >
            {t("Restore tracking", "确认恢复")}
          </button>
        </>
      )}
      {step === "reminders" && (
        <>
          <p>
            {t(
              "App reminders and imported calendar events are independent. Enabling both may notify you twice.",
              "应用提醒和系统日历相互独立，同时开启可能收到两次提醒。",
            )}
          </p>
          <button
            className="row"
            role="switch"
            aria-checked={!b.muted}
            onClick={() => update({ muted: !b.muted })}
          >
            {t("App reminders", "应用提醒")}
            <b>{b.muted ? t("Off", "已关闭") : t("On", "已开启")}</b>
          </button>
          <p>
            {state === "confirmed"
              ? t("Calendar import confirmed by you.", "你已确认导入日历。")
              : state === "outdated"
                ? t("Calendar reminder needs updating.", "日历提醒需要更新。")
                : state === "exported"
                  ? t(
                      "File generated. Import it in your calendar.",
                      "文件已生成，请打开文件完成导入。",
                    )
                  : t("No calendar import recorded.", "尚未记录日历导入。")}
          </p>
          {state === "exported" &&
            row(t("I imported it", "我已导入"), () =>
              update({ calendar: { ...b.calendar, status: "confirmed" } }),
            )}
          {row(
            state === "none"
              ? t("Export .ics", "导出日历文件")
              : t("Download again", "重新下载日历文件"),
            async () => {
              if (lock.current) return;
              if (
                (b.calendar || b.series) &&
                !(await ask(
                  t(
                    "Another import may cause duplicate reminders. Continue?",
                    "再次导入可能重复提醒，仍要继续吗？",
                  ),
                ))
              )
                return;
              lock.current = true;
              setTimeout(() => {
                lock.current = false;
              }, 1000);
              try {
                const info = exportInfo(b);
                downloadCalendar(b, info, zh);
                fail(!update({ calendar: info }));
              } catch {
                fail(true);
              }
            },
          )}
          {error && (
            <p role="alert">
              {t("Check downloads and retry.", "请检查下载记录后重试。")}
            </p>
          )}
          {state !== "none" &&
            row(t("Reset import status", "重置导入状态"), () =>
              update({ calendar: { ...b.calendar, status: "none" } }),
            )}
          <p>{external}</p>
        </>
      )}
      {step !== "main" && (
        <button className="subtle" onClick={() => set("main")}>
          {t("Back", "返回")}
        </button>
      )}
    </div>
  );
}
