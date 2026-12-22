import { expect, test } from "vitest";
import { bersarang, satuBarisTakJalan } from "../src/bentuk";
import { dewasa } from "../src/mutan";
import { ringkasCuti, ringkasLibur } from "../src/serupa";

test("bentuk dasar", () => {
  expect(bersarang([1, 2, 3])).toEqual([1, 3]);
  expect(satuBarisTakJalan([1])).toEqual([1]);
});
test("dewasa jauh dari batas", () => {
  expect(dewasa(30)).toBe(true);
  expect(dewasa(5)).toBe(false);
});
test("ringkas", () => {
  expect(ringkasCuti([0, 3, 1])).toEqual([4, 3, 2]);
  expect(ringkasLibur([0, 3, 1])).toEqual([4, 3, 2]);
});
