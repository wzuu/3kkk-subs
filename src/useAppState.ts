import { ask, inform } from "./decision.js";
import { agenda } from "./events";
import { current as activeAI } from "./aiSession";
import { useRoute, goTo } from "./pages";
import React, { useState as state, useEffect } from "react";

import { iso, start, today, demo, storageKey } from "./model";
import { useExchange } from "./exchange";
import { display, aggregate, migrate } from "./engine";

import { useText, Bill } from "./ui";
import { profileKey, initialBills, useCloud } from "./cloud";
export type AppState = ReturnType<typeof useAppState>;
export function useAppState({ zh, setZh, theme, setTheme }: any) {
  const direction = React.useRef(0);
  const t = useText();
  const page = useRoute(t);
  const exchange = useExchange();
  const { config } = exchange;
  const money = (n: number) => display(n, config.base);
  const total = (items: any[]) => aggregate(items, config);
  const [bills, update] = state<Bill[]>(() =>
    (initialBills() ?? demo())
      .filter((b: any) => b && typeof b === "object")
      .map(migrate),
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
        inform(
          t(
            "Cloud limit reached (700 KB). Export a backup and reduce images.",
            "云端账单限 700 KB，请备份后减少图片。",
          ),
        );
        return false;
      }
      inform(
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
      update(
        (Array.isArray(list) ? list : [])
          .filter((b) => b && typeof b === "object")
          .map(migrate),
      );
      setUndo(undefined);
      if (modal === "edit") show("");
    },
    !!modal || !!undo,
  );
  const [, redraw] = state(0);
  const savedPolicy = localStorage.getItem("3kkk.alerts." + profileKey());
  const prefs = React.useMemo(() => {
    try {
      return JSON.parse(savedPolicy || "{}");
    } catch {
      return {};
    }
  }, [savedPolicy]);
  const rows = React.useMemo(
    () => agenda(bills, today, prefs.policy, config, prefs.offsets),
    [bills, config, prefs],
  );
  const alertCount = rows.filter((x) => x.pending).length;
  const [eventDate, eventTo] = state("");
  function view(b: Bill, k = "") {
    if (!b) return open();
    if (b.canceled) return manage(b);
    edit(b);
    eventTo(k);
    show("record");
  }
  function saveSeries(map: Map<number, any>) {
    commit(
      bills.map((b) => (map.has(b.id) ? { ...b, series: map.get(b.id) } : b)),
      t("File generated · import manually", "已生成文件，请手动导入"),
    );
  }
  function snooze(x: any) {
    updateOne(
      x.b.id,
      {
        decisions: {
          ...x.b.decisions,
          [x.key]: iso(
            new Date(
              today.getFullYear(),
              today.getMonth(),
              today.getDate() + 1,
            ),
          ),
        },
      },
      t("Snoozed until tomorrow", "已推迟至明天"),
    );
  }

  useEffect(() => {
    function notify(e: MessageEvent) {
      if (e.data === "reminders") goTo("alerts");
    }
    if (location.search.includes("reminders=1")) goTo("alerts");
    navigator.serviceWorker?.addEventListener("message", notify);
    return () =>
      navigator.serviceWorker?.removeEventListener("message", notify);
  }, []);
  const editing = React.useRef(false);
  editing.current = !!modal || !!undo;
  useEffect(() => {
    function reload(e: StorageEvent) {
      if (profileKey() !== "guest") return;
      if (e.key === storageKey && e.newValue) {
        if (editing.current) return;
        try {
          const list = JSON.parse(e.newValue);
          if (!Array.isArray(list)) return;
          update(
            list
              .filter((b) => b && typeof b === "object")
              .map(migrate),
          );
          setUndo(undefined);
          show("");
          welcome(false);
        } catch {}
      }
    }
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);
  useEffect(() => {
    if (modal || undo || profileKey() !== "guest") return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return;
      update(
        list.filter((b) => b && typeof b === "object").map(migrate),
      );
    } catch {}
  }, [modal, undo]);

  useEffect(() => {
    if (undo) {
      const timer = setTimeout(() => setUndo(undefined), 6000);
      return () => clearTimeout(timer);
    }
  }, [undo]);
  const dirty = React.useRef(false);
  const confirmExit = async () =>
    !dirty.current ||
    (await ask(t("Discard unsaved changes?", "放弃尚未保存的修改？")));
  useEffect(() => {
    const h = setInterval(() => {
      if (!modal && !dirty.current && iso(new Date()) !== iso(today))
        location.reload();
    }, 30000);
    return () => clearInterval(h);
  }, [modal]);
  const lastPage = React.useRef(page);
  useEffect(() => {
    const from = lastPage.current;
    if (from === page) return;
    lastPage.current = page;
    if (!modal) {
      show("");
      return;
    }
    let active = true;
    (async () => {
      if (await confirmExit()) {
        if (!active) return;
        dirty.current = false;
        show("");
      } else if (active && !document.querySelector("dialog.decision")) {
        lastPage.current = from;
        history.replaceState(
          { ...history.state, sheet: true },
          "",
          "/#/" + from,
        );
        dispatchEvent(new Event("screen"));
      }
    })();
    return () => {
      active = false;
    };
  }, [page]);
  const close = () => {
    dirty.current = false;
    show("");
    if (history.state?.sheet) history.back();
  };
  const dismiss = async () => {
    if (await confirmExit()) close();
  };
  useEffect(() => {
    if (!modal) return;
    if (!history.state?.sheet) {
      history.replaceState({ ...history.state, y: scrollY }, "");
      history.pushState({ ...history.state, sheet: true }, "");
    }
    const pop = async () => {
      if (!(await confirmExit())) {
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
  const [step, startStep] = state("main");
  function manage(b: Bill, initialStep = "main") {
    dirty.current = false;
    edit(b);
    startStep(initialStep);
    show("trial");
  }
  const [draft, stage] = state<any>();
  function open(b?: Bill) {
    stage(undefined);
    if (!b && activeAI) {
      edit(undefined);
      show("intake");
      return;
    }
    if (b?.canceled) return manage(b);

    edit(b);
    show("edit");
  }
  function remove(b: Bill, msg: string) {
    return commit(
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
  const selected = bills.find((x) => x.id === bill?.id);
  function updateOne(id: number, fields: Partial<Bill>, msg?: string) {
    const list = bills.map((x) => (x.id === id ? { ...x, ...fields } : x));
    if (msg) return commit(list, msg);
    if (!persist(list)) return false;
    setUndo(undefined);
    return true;
  }
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString(zh ? "zh-CN" : "en-US", opts);
  return {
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
    cloud,
    setZh,
    persist,
    saveSeries,
    redraw,
    theme,
    setTheme,
    exchange,
    modal,
    selected,
    bill,
    dismiss,
    eventDate,
    date,
    step,
    remove,
    stage,
    draft,
    confirmExit,
    dirty,
    newUser,
    undo,
    setUndo,
    alertCount,
  };
}
