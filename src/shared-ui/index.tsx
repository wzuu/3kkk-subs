import { useLayoutEffect, useRef, type ComponentProps } from "react";
import "./theme.css";

export function Avatar({
  src,
  fallback = "/bills.svg",
  size = 32,
}: {
  src?: string;
  fallback?: string;
  size?: number;
}) {
  return (
    <img
      className="sk-avatar"
      width={size}
      height={size}
      src={src || fallback}
      alt=""
      referrerPolicy="no-referrer"
      onError={(event) => {
        const img = event.currentTarget;
        if (img.getAttribute("src") !== fallback) img.src = fallback;
      }}
    />
  );
}

export function Button({
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button">) {
  return <button type={type} className={"sk-button " + className} {...props} />;
}

export function Modal({
  dismiss,
  children,
  ...props
}: Omit<ComponentProps<"dialog">, "ref" | "open" | "onCancel"> & {
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      {...props}
      data-sk-modal=""
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      {children}
    </dialog>
  );
}
