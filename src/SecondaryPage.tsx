import { ask } from "./decision.js";
import { Center } from "./lifecycle";
import { exportBundle } from "./calendar";
import { Welcome, Feedback, PageTitle, Menu, goTo } from "./pages";
import React from "react";

import { Check, CalendarDays } from "lucide-react";
import { demo } from "./model";

import { Logo, PlainGroup, themes } from "./ui";
function Manage({ t, commit }: any) {
  return (
    <div className="manage row">
      {[t("Reset demo data", "重置演示数据"), t("Clear all", "清空全部")].map(
        (x, i) => (
          <button
            type="button"
            key={i}
            onClick={async () => {
              if (await ask(x + "?")) commit(i ? [] : demo(), x);
            }}
          >
            {x}
          </button>
        ),
      )}
    </div>
  );
}
const Account = React.lazy(() =>
  import("./account").then((m) => ({ default: m.Account })),
);
const Alerts = React.lazy(() =>
  import("./account").then((m) => ({ default: m.Alerts })),
);
const Policy = React.lazy(() =>
  import("./account").then((m) => ({ default: m.Policy })),
);
const AISettings = React.lazy(() =>
  import("./intake").then((m) => ({ default: m.AISettings })),
);
const Tools = React.lazy(() =>
  import("./finance").then((m) => ({ default: m.Tools })),
);

import type { AppState } from "./useAppState";
export default function SecondaryPage({
  page,
  t,
  cloud,
  zh,
  setZh,
  persist,
  config,
  bills,
  commit,
  rows,
  view,
  prefs,
  saveSeries,
  open,
  redraw,
  theme,
  setTheme,
  exchange,
}: AppState) {
  return (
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
          <Welcome {...{ t, zh, setZh, persist, Logo }} guide bills={demo()} />
        )}
        {["account", "devices", "versions", "security"].includes(page) && (
          <Account {...{ page, goTo, t, cloud, bills, commit }} />
        )}
        {page === "alerts" && (
          <Center
            {...{ rows, bills, t, view, prefs, config }}
            exportAll={() => exportBundle(bills, prefs, zh, saveSeries)}
          />
        )}
        {page === "notifications" && (
          <Alerts {...{ t, cloud, zh }} reload={() => redraw((x) => x + 1)} />
        )}
        {page === "ai" && <AISettings t={t} />}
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
            <div className="extras">
              {["Aurora", "Mint", "Ocean", "Rose", "Amber", "PearlWhite"].map(
                (x, i) => (
                  <button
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
        )}
        {page === "about" && (
          <div className="brandPage">
            <img src="/bills.svg" width="70" alt="" />
            <h2>三块订阅</h2>
            <small>Bill Calendar · v5.0</small>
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
          ["stats", "history", "payments", "rates", "data", "about"].includes(
            page,
          ) && (
            <Tools
              {...{
                ...exchange,
                page,
                t,
                bills,
                commit,
                open: view,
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
  );
}
