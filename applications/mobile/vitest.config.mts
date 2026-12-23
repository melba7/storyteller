import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    include: [
      "store/**/*.test.ts",
      "modules/**/*.test.ts",
      "components/**/*.test.ts",
      // LOFI-FORK: the fork's own look and its fixes for the Books side
      "apple-look/**/*.test.ts",
      "lofi/**/*.test.ts",
      "podcasts/**/*.test.ts",
    ],
    testTimeout: 0,
    hookTimeout: 0,
  },
})
