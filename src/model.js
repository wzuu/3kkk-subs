const brands = {
  Spotify: ["spotify", 11.99, "#1db954"],
  Netflix: ["netflix", 17.99, "#e50914"],
  ChatGPT: ["openai", 20, "#10a37f"],
  Claude: ["claude", 20, "#dc7957"],
  Figma: ["figma", 15, "#151519"],
  YouTube: ["youtube", 13.99, "#ff1414"],
  "iCloud+": ["icloud", 2.99, "#e6f3ff"],
  Dropbox: ["dropbox", 11.99, "#1164ff"],
  Notion: ["notion", 10, "#ffffff"],
  Audible: ["audible", 14.95, "#ff9900"],
  Custom: ["custom", 0, "#747782"],
};
const art = {
  figma:
    '<rect x="4" width="16" height="8" rx="4" fill="#ff5638"/><path d="M12 0h4a4 4 0 0 1 0 8h-4" fill="#ff858c"/><path d="M12 8H8a4 4 0 0 0 0 8h4" fill="#a259ff"/><circle cx="16" cy="12" r="4" fill="#1bc4ff"/><path d="M12 16H8a4 4 0 1 0 4 4" fill="#12d19a"/>',
  icloud:
    '<path fill="#40a6ff" d="M6 19a5 5 0 0 1-1-10 7 7 0 0 1 13.5 1A4.5 4.5 0 1 1 19 19Z"/>',
  drive:
    '<path fill="#ffba00" d="M8 2h8l8 14h-8Z"/><path fill="#0eac61" d="M8 2 0 16l4 6 8-13Z"/><path fill="#3885ff" d="M4 22l4-7h16l-4 7Z"/>',
};
const pad = (n) => String(n).padStart(2, "0"),
  iso = (d) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const local = (s) => new Date(s + "T00:00:00"),
  fmt = (d, o) => d.toLocaleDateString("en-US", o);
const short = (d) => fmt(d, { month: "short", day: "numeric" }),
  money = (n) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const start = (d, offset = 0) =>
  new Date(d.getFullYear(), d.getMonth() + offset, 1);
const onDay = (d, n) =>
  new Date(
    d.getFullYear(),
    d.getMonth(),
    Math.min(n, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()),
  );
let today = local(iso(new Date()));
function nextDay(day) {
  const d = onDay(today, day);
  return d < today ? onDay(start(today, 1), day) : d;
}
function demo() {
  return [
    [1, "Rent", 1850, "house", "#5278ef", "Bill"],
    [2, "Notion"],
    [5, "Transfer", 45, "arrow-left-right", "#ff932e", "Bill"],
    [6, "Google Drive", 1.99, "drive", "#ffffff"],
    [8, "Water", 39, "droplet", "#3498fa", "Utility"],
    [10, "Internet", 55, "wifi", "#9459ed", "Utility"],
    [12, "Electricity", 92, "zap", "#ff9719", "Utility"],
    [15, "Cloud", 9.99, "cloud", "#32bd79"],
    [18, "Spotify"],
    [18, "iCloud+"],
    [20, "Insurance", 85, "shield-check", "#27b578", "Bill"],
    [21, "Figma"],
    [21, "ChatGPT"],
    [21, "Claude"],
    [22, "Membership", 12, "equal", "#151516"],
    [24, "Dropbox"],
    [26, "Phone", 65, "phone", "#39bf6a", "Utility"],
    [26, "Audible"],
    [27, "YouTube Premium"],
    [28, "Netflix"],
  ].map(
    ([billingDay, name, price, icon, color, category = "Subscription"], id) => {
      const preset = brands[name.split(" ")[0]];
      return {
        id,
        name,
        price: price ?? preset[1],
        icon: icon ?? preset[0],
        color: color ?? preset[2],
        billingDay,
        category,
        frequency: "Monthly",
        isTrial: billingDay === 27,
        remindBeforeDays: 3,
        notes: "",
        nextDate: iso(nextDay(billingDay)),
        demo: true,
      };
    },
  );
}
const storageKey = "bills.v1";
function download(b, zh = false) {
  const stamp = (d) => iso(d).replaceAll("-", "");
  const clean = b.name.replace(/[\\,;]/g, "\\$&").replace(/[\r\n]/g, " ");
  const file = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//3KKK Subscriptions//EN",
    "BEGIN:VEVENT",
    "UID:" + b.id + "-" + stamp(b.date) + "@subs.3kkk.cn",
    "DTSTAMP:" +
      new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
      "Z",
    "DTSTART;VALUE=DATE:" + stamp(b.date),
    "DTEND;VALUE=DATE:" + stamp(new Date(+b.date + 36 * 3600000)),
    "SUMMARY:" + clean + (zh ? " 试用到期" : " trial ends"),
    (zh
      ? "DESCRIPTION:请在续费前取消。续费金额 "
      : "DESCRIPTION:Cancel before renewal. Renews at ") +
      b.price
        .toLocaleString("en-US", {
          style: "currency",
          currency: b.currency || "USD",
        })
        .replaceAll(",", "\\,"),
    "BEGIN:VALARM",
    "TRIGGER:-P" + b.remindBeforeDays + "D",
    "ACTION:DISPLAY",
    "DESCRIPTION:" + clean + (zh ? " 试用即将到期" : " trial ends soon"),
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const a = document.createElement("a");
  a.download = b.name + ".ics";
  a.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export {
  brands,
  art,
  iso,
  local,
  short,
  money,
  start,
  today,
  nextDay,
  demo,
  storageKey,
  download,
};
