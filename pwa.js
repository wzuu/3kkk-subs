import fs from "node:fs";
import { createHash } from "node:crypto";
const urls = fs
  .readdirSync("dist", { recursive: true })
  .filter((n) => !fs.statSync("dist/" + n).isDirectory() && n !== "sw.js")
  .map((n) => "/" + n);
const hash = createHash("sha256");
for (const url of urls) hash.update(fs.readFileSync("dist" + url));
const code = fs.readFileSync("worker.js", "utf8");
fs.writeFileSync(
  "dist/sw.js",
  "const files=" +
    JSON.stringify(urls) +
    ', cacheName="3kkk-' +
    hash.update(code).digest("hex").slice(0, 14) +
    '";\n' +
    code,
);
