import { RecordView } from "./lifecycle";
import { TrialManager } from "./trials";
import { goTo } from "./pages";
import React from "react";
import { GlassButton as Button } from "./components/liquid-glass/glass-button";

import { X, Check } from "lucide-react";
import { iso, today } from "./model";
import { display, atDay, trialOn as activeTrial } from "./engine";

import { Bill, Logo, PanelGlass, Panel } from "./ui";
import type { AppState } from "./useAppState";
const Intake = React.lazy(() =>
  import("./intake").then((m) => ({ default: m.Intake })),
);
const Editor = React.lazy(() => import("./Editor"));
export default function BillPanel({
  modal,
  selected,
  bill,
  t,
  dismiss,
  eventDate,
  zh,
  open,
  manage,
  updateOne,
  prefs,
  config,
  saveSeries,
  bills,
  date,
  fmt,
  money,
  total,
  view,
  show,
  step,
  remove,
  stage,
  commit,
  draft,
  confirmExit,
  dirty,
}: AppState) {
  const details = atDay(bills, date);
  const dayTitle =
    (details.length ? money(total(details)) + t(" on ", " · ") : "") +
    fmt(date, { month: "short", year: "numeric", day: "numeric" });
  const title =
    modal === "record"
      ? t("Bill details", "账单详情")
      : modal === "day"
        ? dayTitle
        : modal === "trial"
          ? selected?.canceled
            ? t("Canceled subscription", "已取消的订阅")
            : t("Manage trial", "管理试用")
          : bill
            ? t("Edit bill", "编辑账单")
            : t("Add bill", "添加账单");

  return (
    <Panel
      kind={["trial", "intake", "record"].includes(modal) ? "day" : modal}
      close={dismiss}
    >
      <div className="row heading">
        <button
          data-glass-host=""
          type="button"
          aria-label={t("Close", "关闭")}
          className="roundGlass glassClose"
          onClick={dismiss}
        >
          <PanelGlass />
          <X />
        </button>
        <h2 id="panel-title">{title}</h2>
        {modal === "edit" && (
          <Button
            aria-label={
              bill ? t("Save changes", "保存修改") : t("Add bill", "添加账单")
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
      {modal === "record" && selected && (
        <RecordView
          key={selected.id}
          b={selected}
          k={eventDate}
          {...{
            t,
            zh,
            Logo,
            open,
            manage,
            updateOne,
            prefs,
            config,
            saveSeries,
          }}
        />
      )}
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
                    : view(bills.find((v) => v.id === b.id)!, iso(date))
                }
              >
                <Logo b={b} />
                <span className="entryName" title={b.name}>
                  {b.name}
                </span>
                {activeTrial(b, date) && (
                  <span className="tag">{t("Trial", "试用")}</span>
                )}
                <b>
                  {b.expiry
                    ? t("Expires", "到期")
                    : display(b.price, b.currency)}
                  {b.settled && <small>{t("Paid", "已支付")}</small>}
                </b>
              </button>
            </div>
          ))
        ) : (
          <p>{t("No bills on this day.", "当天没有账单。")}</p>
        ))}
      {modal === "trial" && selected && (
        <TrialManager
          b={selected}
          {...{ t, zh, Logo }}
          initialStep={step}
          edit={() => open(selected)}
          update={(v: Partial<Bill>) => updateOne(selected.id, v)}
          commit={(v: Partial<Bill>, msg: string) =>
            updateOne(selected.id, v, msg)
          }
          remove={() => remove(selected, t("Record deleted", "已删除账单记录"))}
        />
      )}
      {modal === "intake" && (
        <Intake
          t={t}
          base={config.newCurrency || config.base}
          manual={(v: any) => {
            stage(v);
            show("edit");
          }}
          multiple={(rows: any[]) =>
            commit(
              [
                ...bills,
                ...rows.map((x) => ({
                  ...x,
                  renewal: "auto",
                  created: iso(today),
                  customReminder: false,
                })),
              ],
              t("Bills added", "已添加账单"),
            )
          }
        />
      )}
      {modal === "edit" && (
        <Editor
          draft={draft}
          manage={async () => {
            if (bill && (await confirmExit())) manage(bill);
          }}
          dirty={dirty}
          initial={bill}
          base={config.newCurrency || config.base}
          view={() => view(bill!)}
          onSave={(b: Bill) =>
            commit(
              bill
                ? bills.map((x) => (x.id === bill.id ? b : x))
                : [...bills, b],
              t("Bill saved", "账单已保存"),
            )
          }
          onDelete={() => remove(bill!, t("Bill deleted", "已删除账单"))}
        />
      )}
    </Panel>
  );
}
