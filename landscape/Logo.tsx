import {
  ArrowLeftRight,
  Cloud,
  Droplet,
  Equal,
  House,
  Phone,
  ShieldCheck,
  Wifi,
  Zap,
} from "lucide-react";
import { art } from "../src/model";
import { Glyph } from "../src/icons";

const lucide: Record<string, any> = {
  house: House,
  "arrow-left-right": ArrowLeftRight,
  droplet: Droplet,
  wifi: Wifi,
  zap: Zap,
  cloud: Cloud,
  "shield-check": ShieldCheck,
  equal: Equal,
  phone: Phone,
};

export function Logo({ b }: { b: any }) {
  const k = String(b.icon || "custom");
  const Icon = lucide[k];
  return (
    <span
      className="logo"
      style={{
        background: b.color || "#747782",
        color: ["spotify", "notion", "drive"].includes(k) ? "#101215" : "white",
      }}
      aria-hidden
    >
      {b.image ? (
        <img alt="" src={b.image} />
      ) : k.startsWith("si-") ? (
        <Glyph icon={k} color={b.color} />
      ) : Object.hasOwn(art, k) ? (
        <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: art[k] }} />
      ) : Icon ? (
        <Icon size={18} />
      ) : (
        (b.name || "+").slice(0, 1)
      )}
    </span>
  );
}
