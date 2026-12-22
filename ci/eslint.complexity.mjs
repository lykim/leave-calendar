// Hanya untuk mengambil CC mentah per fungsi: ambang 0 membuat semua fungsi dilaporkan.
import tseslint from "typescript-eslint";

export default [
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "off" },
    rules: { complexity: ["error", { max: 0 }] },
  },
];
