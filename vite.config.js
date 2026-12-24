import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
// Ask browsers to use the kit's own fallback on slow software renderers.
// Keep the upstream registry files unchanged.
const avoidSoftwareGL = {
  name: "avoid-software-gl",
  enforce: "pre",
  transform(code, id) {
    if (!id.includes("/liquid-glass/")) return;
    return code.replaceAll(
      "getContext('webgl2', { alpha:",
      "getContext('webgl2', { failIfMajorPerformanceCaveat: true, alpha:",
    );
  },
};
export default defineConfig({
  plugins: [avoidSoftwareGL, tailwind()],
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
