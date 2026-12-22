import { defineConfig } from "vitest/config";

// Mutation memakai tes lemah; TES=kuat menambah tes penguat untuk membuktikan mutant kontrol tertangkap.
const tes = ["test/penuh.test.ts", "test/lemah.test.ts"];
if (process.env.TES === "kuat") tes.push("test/kuat.test.ts");

export default defineConfig({ test: { include: tes } });
