import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // frontend/src/api diuji dari sini; dependensinya dipasang di contracts/node_modules.
    alias: { 'openapi-fetch': fileURLToPath(import.meta.resolve('openapi-fetch')) },
  },
  test: { include: ['tooling/**/*.test.mjs'], testTimeout: 30_000 },
});
