import { expect, test } from "vitest";
import { dewasa } from "../src/mutan";

test("dewasa tepat batas", () => {
  expect(dewasa(18)).toBe(true);
  expect(dewasa(17)).toBe(false);
});
