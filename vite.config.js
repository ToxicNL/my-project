import { defineConfig } from "vite";
import { normalizeBasePath, previewHardeningPlugin } from "./preview-hardening.js";

export default defineConfig({
  base: normalizeBasePath(process.env.BASE_PATH),
  plugins: [previewHardeningPlugin()],
  test: {
    include: ["tests/**/*.test.js"],
    benchmark: {
      include: ["tests/**/*.bench.js"],
    },
  },
});
