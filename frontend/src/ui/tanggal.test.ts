import { describe, expect, it } from "vitest";
import { addDays, addMonths, formatLong, monthTitle, monthWeeks, returnDate, shiftMonth } from "./tanggal";

describe("tanggal perusahaan", () => {
  it("menghitung hari melewati batas bulan dan tahun", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("menyusun minggu mulai Senin dengan sel kosong di luar bulan", () => {
    const weeks = monthWeeks("2027-03");
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe("2027-03-01");
    expect(weeks[4]).toEqual(["2027-03-29", "2027-03-30", "2027-03-31", null, null, null, null]);
    expect(monthWeeks("2027-04")[0].slice(0, 4)).toEqual([null, null, null, "2027-04-01"]);
  });

  it("menulis tanggal dalam bahasa Indonesia", () => {
    expect(formatLong("2027-03-10")).toBe("Rabu, 10 Maret 2027");
    expect(monthTitle("2027-03")).toBe("Maret 2027");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });

  it("memindah ke tanggal yang sama atau terakhir di bulan lain", () => {
    expect(shiftMonth("2027-03-10", 1)).toBe("2027-04-10");
    expect(shiftMonth("2027-03-31", -1)).toBe("2027-02-28");
  });

  it("hari kembali kerja adalah sesudah rentang yang bersambung", () => {
    const first = { scheduleId: "a", startDate: "2027-02-22", endDate: "2027-03-14" };
    const next = { scheduleId: "b", startDate: "2027-03-15", endDate: "2027-03-16" };
    expect(returnDate(first, [first])).toBe("2027-03-15");
    expect(returnDate(first, [first, next])).toBe("2027-03-17");
  });
});

describe("nama bulan dan hari", () => {
  it("dua belas bulan", () => {
    const titles = Array.from({ length: 12 }, (_, i) => monthTitle(addMonths("2027-01", i)));
    expect(titles.join(", ")).toBe(
      "Januari 2027, Februari 2027, Maret 2027, April 2027, Mei 2027, Juni 2027, " +
        "Juli 2027, Agustus 2027, September 2027, Oktober 2027, November 2027, Desember 2027",
    );
  });

  it("tujuh hari, mulai Senin", () => {
    const days = Array.from({ length: 7 }, (_, i) => formatLong(addDays("2027-03-01", i)).split(",")[0]);
    expect(days.join(" ")).toBe("Senin Selasa Rabu Kamis Jumat Sabtu Minggu");
  });
});
