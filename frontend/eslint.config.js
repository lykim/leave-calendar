// Hanya pengukur kompleksitas siklomatik (ADR-009). Tanpa rule gaya.
import parser from "@typescript-eslint/parser";

export default [
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { parser },
    rules: { complexity: ["error", 10] },
  },
];
