import { GlassLayer } from "./components/liquid-glass/glass-layer";
import React from "react";

import { createPortal } from "react-dom";
import { art } from "./model";
import { Glyph } from "./icons";

export type Bill = {
  name: string;
  price: number;
  billingDay: number;
  icon: string;
  id: number;
  nextDate: string;
  category: string;
  frequency: string;
  notes: string;
  color: string;
  isTrial: boolean;
  remindBeforeDays: number;
  currency: string;
  payments: any[];
  image?: string;
  website?: string;
  renewal?: "auto" | "manual" | "end";
  channel?: string;
  purpose?: string;
  manageUrl?: string;
  stopped?: string;
  created?: string;
  changes?: any[];
  customReminder?: boolean;
  decisions?: Record<string, string>;
  series?: any;
  canceled?: boolean;
  muted?: boolean;
  calendar?: {
    uid: string;
    signature: string;
    sequence: number;
    status: "exported" | "confirmed" | "none";
  };
  paused?: boolean;
  archived?: boolean;
  interval?: number;
  demo?: boolean;
};
export const language = React.createContext(false);
export const useText = () => {
  const zh = React.useContext(language);
  return (en: string, cn: string) => (zh ? cn : en);
};
export const themes = ["Light", "Dark", "System"];
export function PanelGlass({ primary = false }: { primary?: boolean }) {
  return (
    <GlassLayer
      surface="liquid"
      backdrop="dialog"
      blur={10}
      tint={primary ? 0.92 : 0.32}
      optics={{
        tintColor: primary ? "#ffce43" : "#99999e",
        rim: 0.18,
        borderAlpha: 0,
        outlineAlpha: 0,
        shadow: 0,
      }}
    />
  );
}
export function Panel({ kind, close, children }: any) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={"panel panel-" + kind}
      aria-labelledby="panel-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.target === e.currentTarget &&
          (e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom)
        )
          close();
      }}
    >
      {children}
    </dialog>,
    document.body,
  );
}
export function PlainGroup({ label, items, labels = items, value, set }: any) {
  return (
    <div className="plain" role="group" aria-label={label}>
      {items.map((x: string, i: number) => (
        <button
          type="button"
          key={x}
          aria-pressed={x === value}
          onClick={() => set(x)}
        >
          {labels[i]}
        </button>
      ))}
    </div>
  );
}
export function Logo({
  b,
}: {
  b: Pick<Bill, "icon" | "name" | "color" | "image">;
}) {
  const k = b.icon;
  return (
    <span
      aria-hidden
      className="logo"
      style={{
        background: b.color,
        color: ["spotify", "notion"].includes(k) ? "#101215" : "white",
      }}
    >
      {b.image ? (
        <img alt="" src={b.image} />
      ) : k.startsWith("si-") ? (
        <Glyph icon={k} color={b.color} />
      ) : Object.hasOwn(art, k) ? (
        <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: art[k] }} />
      ) : k === "custom" ? (
        b.name[0] || "+"
      ) : (
        <svg viewBox="0 0 24 24">
          <use href={"#i-" + k} />
        </svg>
      )}
    </span>
  );
}

export function BillRow({
  b,
  name = b.name,
  detail,
  amount,
  estimate,
  onClick,
  className,
  disabled,
  children,
}: {
  b: Pick<Bill, "icon" | "name" | "color" | "image">;
  name?: string;
  detail?: React.ReactNode;
  amount: React.ReactNode;
  estimate?: string;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const label = (
    <strong className="entryName" title={name}>
      {name}
    </strong>
  );
  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      disabled={disabled}
    >
      <Logo b={b} />
      {detail != null ? (
        <span>
          {label}
          <small>{detail}</small>
        </span>
      ) : (
        label
      )}
      <b>
        {amount}
        {estimate && <small>{estimate}</small>}
      </b>
      {children}
    </button>
  );
}

export function Columns({
  children,
  splitAt,
}: {
  children: React.ReactNode;
  splitAt: number;
}) {
  const sections = React.Children.toArray(children);
  return (
    <>
      <div className="splitPane">{sections.slice(0, splitAt)}</div>
      <div className="splitPane">{sections.slice(splitAt)}</div>
    </>
  );
}
