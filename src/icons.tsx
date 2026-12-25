import "./brands/fonts.css";
import { useState } from "react";
import data from "./catalog.json";
import { brands } from "./model";
const catalog: Record<string, string[]> = data;
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const aliases: Record<string, string> = {
  chatgpt: "openai",
  claude: "claude",
  youtube: "youtube",
  youtu: "youtube",
  icloud: "icloud",
  b站: "bilibili",
  哔哩哔哩: "bilibili",
  微信: "wechat",
  支付宝: "alipay",
  谷歌: "google",
  奈飞: "netflix",
  油管: "youtube",
  网飞: "netflix",
  推特: "x",
  twitter: "x",
  谷歌云端硬盘: "drive",
  googledrive: "drive",
  谷歌云: "googlecloud",
  亚马逊: "amazonprime",
  淘宝: "taobao",
  百度: "baidu",
};
const entries = Object.entries(catalog);
const getPreset = (icon: string) =>
  Object.entries(brands).find(([, b]) => b[0] === icon);
const exceptional: Record<string, string[]> = {
  drive: ["Google Drive", "#ffffff"],
  deepseek: ["DeepSeek", "#5069fa"],
  cursor: ["Cursor", "#171718"],
  gemini: ["Gemini", "#5082ff"],
  qq: ["QQ", "#149af7"],
  腾讯视频: ["腾讯视频", "#178efc"],
  爱奇艺: ["爱奇艺", "#02b94f"],
  网易云音乐: ["网易云音乐", "#e72c32"],
  微信读书: ["微信读书", "#298be8"],
  qq音乐: ["QQ 音乐", "#06c07d"],
  优酷: ["优酷", "#22aaff"],
  美团: ["美团", "#ffbd20"],
  芒果tv: ["芒果 TV", "#fe7200"],
};
export function identify(raw: string) {
  const name = raw.trim();
  if (!name) return;
  let key = norm(name);
  if (name.includes(".")) {
    try {
      const url = new URL(name.includes("://") ? name : "https://" + name);
      if (!["https:", "http:"].includes(url.protocol)) return;
      const host = url.hostname.replace(/^www\./, "");
      const part = host.split(".");
      key = norm(
        part.at(
          -(["com.cn", "co.uk", "com.au"].some((x) => host.endsWith(x))
            ? 3
            : 2),
        ) || "",
      );
      if (host === "drive.google.com") key = "googledrive";
      if (host === "gemini.google.com") key = "googlegemini";
    } catch {
      return;
    }
  }
  const id = Object.hasOwn(aliases, key) ? aliases[key] : key;
  const known = getPreset(id);
  if (known)
    return {
      name: known[0] === "YouTube" ? "YouTube Premium" : known[0],
      icon: id,
      color: known[1][2],
      image: undefined,
    };
  const hit = entries.find(([slug, row]) => slug === id || norm(row[0]) === id);
  if (hit)
    return {
      name: hit[1][0],
      icon: "si-" + hit[0],
      color: hit[1][1],
      image: undefined,
    };
  if (Object.hasOwn(exceptional, id))
    return {
      name: exceptional[id][0],
      color: exceptional[id][1],
      icon: id === "drive" ? "drive" : "custom",
      image: undefined,
    };
}
export function Glyph({ icon, color }: { icon: string; color: string }) {
  const glyph = catalog[icon.slice(3)]?.[2];
  if (!glyph) return null;
  const [a, b, c] = color
    .slice(1)
    .match(/../g)
    ?.map((v) => parseInt(v, 16)) || [0, 0, 0];
  return (
    <svg viewBox="0 0 24 24">
      <text
        x="0"
        y="24"
        style={{ font: "24px SubsBrands", letterSpacing: 0 }}
        fill={a * 0.299 + b * 0.587 + c * 0.114 > 175 ? "#18191b" : "white"}
      >
        {glyph}
      </text>
    </svg>
  );
}
export function Library({ b, patch, t, Logo }: any) {
  const [group, pick] = useState(0);
  const [recent, remember] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.recentIcons || "[]");
    } catch {
      return [];
    }
  });
  const groups = [
    [],
    recent,
    [
      "Netflix",
      "Spotify",
      "YouTube",
      "Audible",
      "Twitch",
      "Disney+",
      "Bilibili",
    ],
    ["ChatGPT", "Claude", "DeepSeek", "Gemini", "Cursor", "Perplexity"],
    [
      "Figma",
      "Notion",
      "Slack",
      "Zoom",
      "GitHub",
      "Dropbox",
      "Google Drive",
      "iCloud+",
    ],
  ];

  const [q, Q] = useState(""),
    [error, setError] = useState(false);
  const list = [
    ...new Set([
      ...Object.keys(brands).filter((k) => k !== "Custom"),
      ...Object.values(exceptional).map((x) => x[0]),
      ...entries.map((x) => x[1][0]),
    ]),
  ].filter((x) => norm(x).includes(norm(q)));
  const direct = identify(q);
  async function upload(f?: File) {
    if (!f) return;
    try {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
        f.size > 3000000
      )
        throw Error();
      const image = await createImageBitmap(f, {
        resizeWidth: 96,
        resizeHeight: 96,
      });
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 96;
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      image.close();
      patch({ image: canvas.toDataURL(), icon: "custom" });
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <div className="artPicker">
      <input
        type="search"
        aria-label={t("Search brands", "搜索品牌")}
        value={q}
        placeholder={t("Search brands or paste a URL", "搜索品牌或输入网址")}
        onChange={(e) => {
          Q(e.target.value);
          pick(0);
        }}
      />
      <div className="iconGroups">
        {[
          t("All", "全部"),
          t("Recent", "最近"),
          t("Media", "娱乐"),
          "AI",
          t("Work", "办公"),
        ].map((label, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={group === i}
            onClick={() => {
              pick(i);
              Q("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {group === 1 && !recent.length && (
        <small>{t("No recently used icons", "暂无最近使用的图标")}</small>
      )}
      <div className="matches">
        {[
          ...new Set([
            ...(direct ? [direct.name] : []),
            ...(group ? groups[group] : list),
          ]),
        ].map((name) => {
          const v = identify(name) || {
            name,
            icon: "custom",
            color: "#485470",
          };
          return (
            <button
              type="button"
              key={name}
              aria-label={name}
              aria-pressed={b.icon === v.icon && v.icon !== "custom"}
              title={name}
              onClick={() => {
                patch({ ...v, image: undefined, name: b.name || name });
                const next = [name, ...recent.filter((x) => x !== name)].slice(
                  0,
                  10,
                );
                remember(next);
                try {
                  localStorage.recentIcons = JSON.stringify(next);
                } catch {}
              }}
            >
              <Logo b={v} />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
      <details>
        <summary>{t("Website & custom image", "网址与自定义图片")}</summary>
        <label>
          {t("Website · matched locally", "网址 · 仅在本地匹配")}
          <input
            maxLength={255}
            value={b.website || ""}
            placeholder="https://…"
            onChange={(e) => {
              const website = e.target.value;
              const v = identify(website);
              patch({
                website,
                ...(v ? { ...v, name: b.name || v.name } : {}),
              });
            }}
          />
        </label>
        <label>
          {t("Custom image · up to 3 MB", "自定义图片 · 最大 3 MB")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </label>
        {error && (
          <small>
            {t("Use PNG, JPEG or WebP.", "请选择 PNG、JPEG 或 WebP。")}
          </small>
        )}
      </details>
    </div>
  );
}
