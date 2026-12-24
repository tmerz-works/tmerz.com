import { defineConfig } from "vite-plus";

export default defineConfig({
  build: {
    outDir: "dist",
    assetsDir: "assets",
  },
  server: {
    port: 3000,
    open: true,
  },

  // Vitest (`vp test`). The generator tests run thousands of towns' worth of
  // checks in plain Node, no browser needed.
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },

  // Oxfmt (`vp fmt`, part of `vp check`). Defaults: 100 columns, double quotes.
  fmt: {
    ignorePatterns: ["dist/**", "public/**"],
  },

  // Oxlint (`vp lint`, part of `vp check`). With typeAware + typeCheck it also
  // runs the TypeScript type check, so `vp check` is the one static check.
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "warn",
    },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ["dist/**"],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",

      // Plain JavaScript hygiene.
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error",
      "no-console": ["error", { allow: ["debug", "warn", "error"] }],
      "no-param-reassign": "error",

      // TypeScript: no escape hatches, promises handled, unions exhaustive.
      "typescript/no-explicit-any": "error",
      "typescript/consistent-type-imports": "error",
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/switch-exhaustiveness-check": "error",
      "typescript/no-unnecessary-condition": "error",
      // `||` stays allowed for strings: an empty string should fall back too.
      "typescript/prefer-nullish-coalescing": ["error", { ignorePrimitives: { string: true } }],
      "typescript/prefer-optional-chain": "error",
      "typescript/restrict-template-expressions": "error",
      "typescript/no-base-to-string": "error",
      "typescript/no-unnecessary-type-arguments": "error",
      "typescript/prefer-readonly": "error",

      // Imports: no cycles, no duplicates; side-effect imports only for CSS.
      "import/no-cycle": "error",
      "import/no-duplicates": "error",
      "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],

      // `[...x].sort()` sorts a copy already; toSorted() is newer than
      // Vite's browser target (Firefox 114).
      "unicorn/no-array-sort": "off",
    },
    overrides: [
      {
        // Tests favour clarity over speed.
        files: ["**/*.test.ts"],
        rules: { "oxc/no-map-spread": "off" },
      },
    ],
  },
});
