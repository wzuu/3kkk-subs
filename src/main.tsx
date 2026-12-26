import "./style.css";
import "./layout.css";
import { useSplitLayout } from "./layout";
import { iso, local, start } from "./model";

import { Dock, Welcome, Status } from "./pages";
import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";

import { Undo2 } from "lucide-react";

import { language, Logo } from "./ui";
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

import CalendarPage from "./CalendarPage";
import { useAppState } from "./useAppState";
const BillPanel = React.lazy(() => import("./BillPanel"));
const SecondaryPage = React.lazy(() => import("./SecondaryPage"));
function Home({ zh, setZh, theme, setTheme }: any) {
  const split = useSplitLayout();
  const model = useAppState({ zh, setZh, theme, setTheme });
  const {
    page,
    t,
    cloud,
    bills,
    persist,
    newUser,
    modal,
    undo,
    setUndo,
    exchange,
    open,
    alertCount,
  } = model;
  const handled = React.useRef(false);
  useEffect(() => {
    if (handled.current || page !== "calendar" || cloud.status === "checking")
      return;
    const url = new URL(location.href);
    const q = url.searchParams;
    if (!q.has("date") && !q.has("bill") && !q.has("action")) return;
    const key = q.get("date") || "";
    const date =
      /^\d{4}-\d{2}-\d{2}$/.test(key) && iso(local(key)) === key
        ? local(key)
        : undefined;
    const id = q.get("bill");
    const add = q.get("action") === "add";
    handled.current = true;
    for (const k of ["date", "bill", "action"]) q.delete(k);
    history.replaceState(history.state, "", url);
    if (date) {
      model.go(start(date));
      model.choose(date);
    }
    if (add) {
      model.open();
      if (date) {
        model.stage({ nextDate: key, billingDay: date.getDate() });
        model.show("edit");
      }
    } else if (id) {
      const b = bills.find((row) => String(row.id) === id && !row.demo);
      if (b) model.view(b, date ? key : "");
      else if (date) model.show("day");
    } else if (date) model.show("day");
  }, [page, cloud.status]);
  const loading = (
    <div role="status" className="blank">
      {t("Loading…", "加载中…")}
    </div>
  );
  return (
    <main
      className="appRoot"
      data-layout={split ? "split" : "compact"}
      data-screen={newUser && page === "calendar" ? "welcome" : page}
    >
      <Status {...{ t, cloud, page }} />
      {page === "calendar" && newUser ? (
        <Welcome {...{ t, bills, zh, setZh, persist, Logo }} />
      ) : page === "calendar" ? (
        <CalendarPage {...model} split={split} />
      ) : (
        <React.Suspense fallback={loading}>
          <SecondaryPage {...model} />
        </React.Suspense>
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
        <React.Suspense fallback={loading}>
          <BillPanel {...model} />
        </React.Suspense>
      )}
    </main>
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
import { reconcileSession } from "./cloud";
reconcileSession()
  .catch(() => {})
  .then(() =>
    createRoot(document.getElementById("root")!).render(
      <AppBoundary>
        <App />
      </AppBoundary>,
    ),
  );
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  (window as any).installEvent = e;
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((r) =>
      window.addEventListener("online", () => r?.update().catch(() => {})),
    )
    .catch(() => {});
}

for (const event of ["gesturestart", "gesturechange", "gestureend"])
  document.addEventListener(event, (e) => e.preventDefault(), {
    passive: false,
  });
document.addEventListener(
  "touchmove",
  (e) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && ["=", "+", "-", "0"].includes(e.key))
    e.preventDefault();
});
