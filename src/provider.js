import { bill } from "./backup.js";
import { iso, today, local } from "./model.js";
import { currencies, frequencies, places } from "./engine.js";
export const vault = "subs.ai.v1";
const bytes = new TextEncoder();
async function derive(password, salt) {
  const p = await crypto.subtle.importKey(
    "raw",
    bytes.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    p,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(cfg, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await derive(password, salt),
    bytes.encode(JSON.stringify(cfg)),
  );
  return JSON.stringify({
    salt: [...salt],
    iv: [...iv],
    data: [...new Uint8Array(data)],
  });
}
export async function unseal(blob, password) {
  const { salt, iv, data } = JSON.parse(blob);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(iv) },
    await derive(password, new Uint8Array(salt)),
    new Uint8Array(data),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
export function endpoint(address) {
  const url = new URL(address.trim());
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.origin === location.origin
  )
    throw Error("address");
  return url.href.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
}
export async function requestAI(cfg, content, signal) {
  const url = endpoint(cfg.url);
  const r = await fetch(url + (content ? "/chat/completions" : "/models"), {
    method: content ? "POST" : "GET",
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: {
      Authorization: "Bearer " + cfg.key.trim(),
      "Content-Type": "application/json",
    },
    body: content
      ? JSON.stringify({
          model: cfg.model.trim(),
          messages: [{ role: "user", content }],
          stream: false,
        })
      : undefined,
    signal,
  });
  if (!r.ok) throw Error(String(r.status));
  const json = await r.json();
  const out = content
    ? json.choices?.[0]?.message?.content
    : json.data?.map((r) => r.id).filter((i) => typeof i === "string");
  if (content ? typeof out !== "string" || !out.trim() : !out?.length)
    throw Error("format");
  return out;
}
export function extractResponse(raw, identify, base) {
  const res = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""),
  );
  const list = Array.isArray(res) ? res : res.bills;
  if (!Array.isArray(list) || !list.length || list.length > 20)
    throw Error("format");
  return list.map((x, i) => {
    const name =
      typeof x?.name === "string"
        ? x.name
            .trim()
            .replace(/\s+/g, " ")
            .replace(/\s+(?:(?:monthly|annual|yearly)\s+)?subscription$/i, "")
            .slice(0, 100)
        : "";
    const date =
      typeof x.nextDate === "string" &&
      /^(19|20|21)\d\d-\d\d-\d\d$/.test(x.nextDate) &&
      iso(local(x.nextDate)) === x.nextDate
        ? x.nextDate
        : "";
    const currency = currencies.includes(x.currency) ? x.currency : "";
    const price =
      typeof x.price === "number" &&
      x.price >= 0 &&
      x.price <= 999999999 &&
      Number(x.price.toFixed(places(currency))) === x.price
        ? x.price
        : "";
    const frequency =
      frequencies.includes(x.frequency) && x.frequency !== "Custom"
        ? x.frequency
        : "";
    const b = {
      name,
      price,
      frequency,
      currency,
      nextDate: date,
      id: Date.now() + i,
      billingDay: Number(date.slice(-2)),
      category: ["Bill", "Utility"].includes(x.category)
        ? x.category
        : "Subscription",
      icon: "custom",
      color: "#567aff",
      ...(identify(name) ??
        (/^ChatGPT\s/i.test(name) ? identify("ChatGPT") : {})),
      isTrial: x.isTrial === true,
      remindBeforeDays: 3,
      notes: "",
      payments: [],
      interval: 1,
    };
    b.name = name;
    const valid = bill.safeParse(b).success;
    return {
      valid,
      b: {
        ...b,
        currency: currency || base,
        frequency: frequency || "Monthly",
        billingDay: b.billingDay || today.getDate(),
      },
      missing: [!name, !date, !currency, !frequency, price === ""],
    };
  });
}
export async function compress(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 15000000
  )
    throw Error("image");
  const img = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    let scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    for (let i = 0; i < 5; i++) {
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.86);
      if (data.startsWith("data:image/jpeg") && data.length < 680000)
        return data;
      scale *= 0.8;
    }
    throw Error("image");
  } finally {
    img.close();
  }
}
