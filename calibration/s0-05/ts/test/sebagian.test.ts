import { expect, test } from "vitest";
import { kontrol } from "../src/kontrol";

test("kontrol tanpa satu baris", () => {
  expect(kontrol(20)).toBeGreaterThan(kontrol(0));
});
