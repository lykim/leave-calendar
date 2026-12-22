import { describe, expect, it } from "vitest";
import { keyAction } from "./navigasi";

const move = (date: string) => ({ type: "move", date });

// Maret 2027: tanggal 1 jatuh Senin, 31 jatuh Rabu.
describe("keyAction", () => {
  it.each([
    ["ArrowLeft", "2027-03-09"],
    ["ArrowRight", "2027-03-11"],
    ["ArrowUp", "2027-03-03"],
    ["ArrowDown", "2027-03-17"],
    ["Home", "2027-03-08"],
    ["End", "2027-03-14"],
  ])("%s dari 10 Maret", (key, target) => {
    expect(keyAction(key, "2027-03-10", "2027-03")).toEqual(move(target));
  });

  it.each([
    ["ArrowLeft", "2027-03-01"],
    ["ArrowUp", "2027-03-07"],
    ["ArrowRight", "2027-03-31"],
    ["ArrowDown", "2027-03-25"],
  ])("%s tidak melintasi bulan dari %s", (key, date) => {
    expect(keyAction(key, date, "2027-03")).toEqual({ type: "stay" });
  });

  it("Home/End dipotong ke tepi bulan", () => {
    expect(keyAction("Home", "2027-04-02", "2027-04")).toEqual(move("2027-04-01"));
    expect(keyAction("End", "2027-03-30", "2027-03")).toEqual(move("2027-03-31"));
  });

  it("Home pada Senin dan End pada Minggu tetap di tempat", () => {
    expect(keyAction("Home", "2027-03-08", "2027-03")).toEqual(move("2027-03-08"));
    expect(keyAction("End", "2027-03-14", "2027-03")).toEqual(move("2027-03-14"));
  });

  it.each(["Enter", " "])("'%s' memilih tanggal", (key) => {
    expect(keyAction(key, "2027-03-10", "2027-03")).toEqual({ type: "select" });
  });

  it("Page Up/Down ke tanggal yang sama atau terakhir", () => {
    expect(keyAction("PageUp", "2027-03-31", "2027-03")).toEqual({ type: "month", date: "2027-02-28" });
    expect(keyAction("PageDown", "2027-12-15", "2027-12")).toEqual({ type: "month", date: "2028-01-15" });
  });

  it.each(["Tab", "Escape", "a"])("%s dibiarkan ke peramban", (key) => {
    expect(keyAction(key, "2027-03-10", "2027-03")).toBeNull();
  });
});
