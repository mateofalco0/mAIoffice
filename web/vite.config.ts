import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test-support/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // The generated protocol and the one-line bootstrap have no logic of their own to test.
      exclude: [
        "src/protocol/**",
        "src/main.tsx",
        "src/test-support/**",
        "src/scene/recording-drawing.ts",
        "src/**/*.test.*",
      ],
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
    },
  },
});
