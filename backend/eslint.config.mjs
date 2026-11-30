import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default [js.configs.recommended, ...tseslint.configs.recommended, {
  files: ["src/**/*.ts"],
  rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }] },
}, {
  files: ["test/**/*.mjs"],
  languageOptions: { globals: { process: "readonly", fetch: "readonly" } },
}];
