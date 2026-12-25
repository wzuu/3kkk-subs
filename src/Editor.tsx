import { ask } from "./decision.js";
import { followingCharge } from "./engine";
import React, { useState as state } from "react";

import { GlassSlideToConfirm } from "./components/liquid-glass/glass-slide-to-confirm";
import { Switch } from "./components/liquid-glass/controls/Switch";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Clock3,
  Pencil,
  Repeat2,
  Bell,
  Gift,
  NotebookPen,
  CalendarDays,
} from "lucide-react";
import { brands, iso, local, today, nextDay } from "./model";
import { Currency } from "./exchange";
import { Library, identify } from "./icons";
import { dueList, places, frequencies, nextFrom } from "./engine";

import { useText, Bill, Logo, PanelGlass, PlainGroup } from "./ui";
function nextEditable(b: Bill) {
  const first = dueList([b]).find((x) => !x.overdue);
  return iso(first?.date ?? nextFrom(b) ?? local(b.nextDate));
}
function IconSheet({ b, patch, preset, t, close }: any) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const [v, update] = state(b);
  const change = (p: any) => update((x: any) => ({ ...x, ...p }));
  React.useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="panel panel-day iconSheet"
      aria-labelledby="iconTitle"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (
          e.target === ref.current &&
          e.clientY < ref.current!.getBoundingClientRect().top
        )
          close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          patch(v);
          close();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement)
            e.preventDefault();
        }}
      >
        <div className="iconTop">
          <button data-glass-host="" type="button" onClick={close}>
            <PanelGlass />
            <span>{t("Cancel", "取消")}</span>
          </button>
          <b id="iconTitle">{t("Pick an icon", "选择图标")}</b>
          <button data-glass-host="" className="minor" type="submit">
            <PanelGlass primary />
            <span>{t("Done", "完成")}</span>
          </button>
        </div>
        <Library
          b={v}
          patch={(p: any) => {
            const brand = Object.keys(brands).find(
              (n) => brands[n][0] === p.icon && n !== "Custom",
            );
            if (brand && !b.name)
              change({
                ...preset(brand),
                ...p,
                name: preset(brand).name,
                ...(String(b.price) !== "" ? { price: b.price } : {}),
              });
            else change(p);
          }}
          t={t}
          Logo={Logo}
        />
        <div className="swatchLine">
          <Logo b={v} />
          <button
            type="button"
            onClick={() => change({ icon: "custom", image: undefined })}
          >
            {t("Initial", "首字母")}
          </button>
          <input
            aria-label={t("Color", "颜色")}
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(v.color) ? v.color : "#567aff"}
            onChange={(e) => change({ color: e.target.value })}
          />
          <input
            aria-label="Hex"
            maxLength={7}
            pattern="#[0-9a-fA-F]{6}"
            required
            value={v.color}
            onChange={(e) => change({ color: e.target.value })}
          />
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
export default function Editor({
  draft,
  dirty,
  manage,
  initial,
  view,
  onSave,
  onDelete,
  base,
}: any) {
  const t = useText();
  const [picking, picker] = state(false);
  const [deleting, toggleDelete] = state(false);
  const [b, set] = state<Bill>(() =>
    initial
      ? {
          ...initial,
          nextDate: nextEditable(initial),
        }
      : {
          name: "",
          renewal: "auto",
          created: iso(today),
          customReminder: false,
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
          ...draft,
        },
  );
  const baseline = React.useRef(JSON.stringify(b));
  dirty.current = !!draft || JSON.stringify(b) !== baseline.current;
  const [last, chooseLast] = state<string | null>(null);
  const patch = (p: any) =>
    set((v) => {
      const next = { ...v, ...p };
      if (last !== null && next.frequency !== "Once" && !("nextDate" in p))
        next.nextDate = followingCharge(next, last);

      return next;
    });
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
      (b.renewal || "auto") === (initial.renewal || "auto") &&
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
    if (!initial?.isTrial || !v.isTrial) delete v.calendar;
    if (
      initial &&
      (initial.price !== v.price || initial.currency !== v.currency)
    )
      v.changes = [
        ...(initial.changes || []),
        { on: iso(today), price: initial.price, currency: initial.currency },
      ].slice(-200);
    if (v.renewal === "end" && initial?.renewal !== "end")
      v.stopped = iso(today);
    if (v.renewal !== "end") delete v.stopped;
    if (initial && initial.renewal !== v.renewal) {
      v.decisions = {};
      delete v.demo;
    }

    delete (v as any).needsReview;
    onSave(v);
  }
  return (
    <form
      id="billForm"
      onInvalidCapture={(e) => {
        const d = (e.target as HTMLElement).closest("details");
        if (d) d.open = true;
      }}
      onSubmit={submit}
    >
      {draft?.needsReview && (
        <label className="tick">
          <input type="checkbox" required />
          {t(
            "I verified the missing fields and defaults.",
            "我已核对缺失字段和默认值。",
          )}
        </label>
      )}
      <section className="formGroup identityCard">
        <div className="heroInput">
          <button
            className="editArt"
            type="button"
            aria-label={t("Pick an icon", "选择图标")}
            onClick={() => picker(true)}
          >
            <Logo b={b} />
            <span>
              <Pencil size={12} />
            </span>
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
      </section>
      {picking && (
        <IconSheet
          b={b}
          patch={patch}
          preset={preset}
          t={t}
          close={() => picker(false)}
        />
      )}
      <div className="formGroup timing">
        <label>
          <span>
            <Repeat2 />
            {t("Repeat", "扣款周期")}
          </span>
          <select
            value={b.frequency}
            onChange={(e) => {
              if (e.target.value === "Once") {
                chooseLast(null);
                patch({ renewal: "auto" });
              }
              patch({ frequency: e.target.value });
            }}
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
            <span>
              <Clock3 />
              {t("Interval in days", "每隔多少天")}
            </span>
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

        {b.frequency !== "Once" && (
          <label>
            <span>
              <Repeat2 />
              {t("Renewal", "续费方式")}
            </span>
            <select
              value={b.renewal || "auto"}
              onChange={(e) => {
                chooseLast(null);
                patch({ renewal: e.target.value });
              }}
            >
              <option value="auto">{t("Automatic", "自动续费")}</option>
              <option value="manual">{t("Manual", "手动续费")}</option>
              <option value="end">{t("End on date", "到期结束")}</option>
            </select>
          </label>
        )}
        <div className="dateLine">
          <div className="anchor">
            <CalendarDays size={18} />
            {b.renewal === "end" ? (
              t("Access ends", "权益到期")
            ) : b.frequency === "Once" ? (
              t("Charge date", "扣款日期")
            ) : (
              <select
                aria-label={t("Date reference", "扣款日期依据")}
                value={last === null ? "next" : "last"}
                onChange={(e) =>
                  chooseLast(e.target.value === "last" ? "" : null)
                }
              >
                <option value="next">
                  {b.isTrial
                    ? t("Trial ends", "试用到期")
                    : b.renewal === "manual"
                      ? t("Expires", "到期日期")
                      : t("Next charge", "下次扣款")}
                </option>
                <option value="last">{t("Last charge", "上次扣款")}</option>
              </select>
            )}
            {b.renewal !== "end" && b.frequency !== "Once" && (
              <ChevronDown size={13} />
            )}
          </div>
          <input
            type="date"
            aria-label={
              last === null
                ? t("Next bill date", "下次扣款日期")
                : t("Last bill date", "上次扣款日期")
            }
            required
            min="1900-01-01"
            max={last === null ? "2199-12-31" : iso(today)}
            value={last ?? b.nextDate}
            onChange={(e) => {
              const d = e.target.value,
                billingDay = Number(d.slice(-2)) || 1;
              if (last !== null) chooseLast(d);
              patch({
                billingDay,
                nextDate:
                  last === null ? d : followingCharge({ ...b, billingDay }, d),
              });
            }}
          />
        </div>
        {last !== null && (
          <div className="chargeHint">
            {last && (
              <div>
                {t("Next charge", "下次扣款")}
                <b>{b.nextDate}</b>
              </div>
            )}
            <small>
              {t(
                "No payment will be recorded.",
                "仅推算日期，不新增付款记录。",
              )}
            </small>
          </div>
        )}
      </div>
      <div className="formGroup extrasGroup">
        <div className="giftRow">
          <Gift size={18} />
          <Switch
            labelSide="left"
            label={t("Free trial", "免费试用")}
            checked={b.isTrial}
            onChange={(isTrial) => patch({ isTrial })}
            size="sm"
          />
        </div>
        <label>
          <span>
            <Bell />
            {t("Remind me", "提醒时间")}
          </span>
          <select
            value={b.customReminder === false ? "default" : b.remindBeforeDays}
            onChange={(e) =>
              patch(
                e.target.value === "default"
                  ? { customReminder: false }
                  : { customReminder: true, remindBeforeDays: +e.target.value },
              )
            }
          >
            <option value="default">{t("By type", "按类型")}</option>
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
        {initial?.isTrial && (
          <button type="button" className="minor" onClick={manage}>
            {t("Manage trial", "管理试用")}
          </button>
        )}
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
      <details className="formGroup moreBill">
        <summary>
          {t("Payment & details", "付款方式与更多设置")}
          <ChevronDown size={16} />
        </summary>
        <label>
          {t("Payment channel", "付款方式")}
          <input
            maxLength={40}
            value={b.channel || ""}
            list="paymentChannels"
            placeholder={t(
              "Name or last four only",
              "渠道名或尾号，勿填完整卡号",
            )}
            pattern="(?!.*(?:[0-9][ -]*){8}).*"
            onChange={(e) => patch({ channel: e.target.value })}
          />
        </label>
        <datalist id="paymentChannels">
          {[
            "支付宝",
            "微信支付",
            "App Store",
            "Apple Pay",
            "Google Play",
            "Visa",
            "Mastercard",
            "PayPal",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </datalist>
        <label>
          {t("Purpose", "用途分类")}
          <input
            maxLength={40}
            value={b.purpose || ""}
            list="purposeList"
            placeholder={t("Choose or enter a tag", "选择或自定义标签")}
            onChange={(e) => patch({ purpose: e.target.value })}
          />
        </label>
        <datalist id="purposeList">
          {t(
            "AI,Entertainment,Cloud,Work,Learning,Games,Living,Other",
            "AI 工具,影音娱乐,云服务,办公软件,学习教育,游戏,生活服务,其他",
          )
            .split(",")
            .map((x: string) => (
              <option key={x}>{x}</option>
            ))}
        </datalist>
        <label>
          {t("Manage URL", "管理网址")}
          <input
            type="url"
            pattern="https://.+"
            maxLength={1024}
            value={b.manageUrl || ""}
            placeholder="https://"
            onChange={(e) => patch({ manageUrl: e.target.value })}
          />
        </label>
        {last === null && b.frequency === "Monthly" && b.renewal !== "end" && (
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
                <option key={i} value={i + 1}>
                  {i === 30 ? t("31 / last day", "31 日 / 月末") : i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
      </details>
      {initial && (
        <button
          type="button"
          className="minor"
          onClick={async () => {
            if (
              !dirty.current ||
              (await ask(t("Discard edits?", "放弃编辑？")))
            ) {
              dirty.current = false;
              view();
            }
          }}
        >
          {t("Details & calendar", "账单详情与日历提醒")}
        </button>
      )}
      <div className="formGroup notesGroup">
        {" "}
        <label>
          <span>
            <NotebookPen />
            {t("Notes", "备注")}
          </span>
          <textarea
            rows={2}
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
            onClick={() => toggleDelete(!deleting)}
          >
            {deleting ? t("Cancel", "取消") : t("Delete", "删除")}
          </button>
        )}
      </div>
      {deleting && (
        <p className="warningText">
          {t(
            "Deletes the bill, not your provider subscription or imported events. Past payments are retained.",
            "仅删除应用内账单，保留历史付款。不会取消服务商续费，也不会删除外部日历事件。",
          )}
        </p>
      )}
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
