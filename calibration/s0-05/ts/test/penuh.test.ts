import { expect, test } from "vitest";
import { kontrol } from "../src/kontrol";

test("kontrol semua baris", () => {
  expect(kontrol(999)).toBeGreaterThan(kontrol(0));
});
