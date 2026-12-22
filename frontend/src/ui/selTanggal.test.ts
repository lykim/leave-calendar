import { describe, expect, it } from "vitest";
import { describeCell } from "./selTanggal";

const items = [
  { scheduleId: "a", startDate: "2027-02-22", endDate: "2027-03-14" },
  { scheduleId: "b", startDate: "2027-03-20", endDate: "2027-03-20" },
];
const describeOn = (date: string) => describeCell(date, items, "2027-03-10", "2027-03-12");

describe("describeCell", () => {
  it("ujung pita mengikuti rentang asli, bukan tepi bulan", () => {
    expect(describeOn("2027-03-01").className).toBe("date-cell is-leave");
    expect(describeOn("2027-03-14").className).toBe("date-cell is-leave is-end");
    expect(describeOn("2027-02-22").className).toBe("date-cell is-leave is-start");
    expect(describeOn("2027-03-20").className).toBe("date-cell is-leave is-start is-end");
  });

  it("hari ini, terpilih, dan label", () => {
    expect(describeOn("2027-03-10")).toEqual({
      className: "date-cell is-leave is-today",
      label: "Rabu, 10 Maret 2027, hari ini, Libur resmi",
    });
    expect(describeOn("2027-03-12").className).toBe("date-cell is-leave is-selected");
    expect(describeOn("2027-03-16")).toEqual({ className: "date-cell", label: "Selasa, 16 Maret 2027" });
  });
});
