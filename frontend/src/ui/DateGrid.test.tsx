import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateGrid } from "./DateGrid";

type Props = Parameters<typeof DateGrid>[0];

function setup(props: Partial<Props> = {}) {
  const handlers = { onFocused: vi.fn(), onSelect: vi.fn(), onMonthKey: vi.fn() };
  render(
    <DateGrid
      month="2027-03"
      items={[]}
      today="2027-03-10"
      selected={null}
      focusOnMount={null}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

const cell = (date: RegExp) => screen.getByRole("gridcell", { name: date });
/** Tanggal sel yang masuk urutan Tab. */
const tabbable = () => screen.getAllByRole("gridcell").filter((c) => c.tabIndex === 0).map((c) => c.textContent);

afterEach(cleanup);

describe("DateGrid: sel aktif awal", () => {
  it.each<[string, Partial<Props>, string]>([
    ["hari ini", {}, "10"],
    ["terpilih mengalahkan hari ini", { selected: "2027-03-20" }, "20"],
    ["fokus tertunda mengalahkan terpilih", { selected: "2027-03-20", focusOnMount: "2027-03-05" }, "5"],
    ["fokus tertunda tanpa pilihan", { focusOnMount: "2027-03-05" }, "5"],
    ["bulan tanpa hari ini: tanggal 1", { today: "2027-04-03" }, "1"],
  ])("%s", (_name, props, date) => {
    setup(props);
    expect(tabbable()).toEqual([date]);
  });
});

describe("DateGrid: fokus saat mount", () => {
  it("tanpa fokus tertunda tidak memanggil onFocused", () => {
    expect(setup().onFocused).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
  });

  it("fokus tertunda difokuskan dan dilaporkan sekali", () => {
    const { onFocused } = setup({ focusOnMount: "2027-03-05" });
    expect(document.activeElement).toBe(cell(/ 5 Maret/));
    expect(onFocused).toHaveBeenCalledTimes(1);
  });

  it("fokus tertunda di luar bulan diabaikan tanpa galat", () => {
    const { onFocused } = setup({ focusOnMount: "2027-04-05" });
    expect(document.activeElement).toBe(document.body);
    expect(onFocused).toHaveBeenCalledTimes(1);
  });
});

describe("DateGrid: interaksi", () => {
  it("klik memindah fokus dan urutan Tab ke sel itu lalu memilihnya", () => {
    const { onSelect } = setup();
    fireEvent.click(cell(/ 18 Maret/));
    expect(document.activeElement).toBe(cell(/ 18 Maret/));
    expect(tabbable()).toEqual(["18"]);
    expect(onSelect).toHaveBeenCalledWith("2027-03-18");
  });

  it("panah memindah urutan Tab dan menahan gulir peramban", () => {
    setup();
    expect(fireEvent.keyDown(cell(/ 10 Maret/), { key: "ArrowRight" })).toBe(false);
    expect(tabbable()).toEqual(["11"]);
  });

  it("panah di tepi bulan tetap di tempat tanpa meminta bulan lain", () => {
    const handlers = setup({ selected: "2027-03-01" });
    expect(fireEvent.keyDown(cell(/ 1 Maret/), { key: "ArrowLeft" })).toBe(false);
    expect(tabbable()).toEqual(["1"]);
    expect(handlers.onMonthKey).not.toHaveBeenCalled();
  });

  it("tombol bukan milik grid dibiarkan tanpa galat", () => {
    const errors = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", errors);
    const handlers = setup();
    expect(fireEvent.keyDown(cell(/ 10 Maret/), { key: "a" })).toBe(true);
    window.removeEventListener("error", errors);
    expect(errors).not.toHaveBeenCalled();
    expect(handlers.onSelect).not.toHaveBeenCalled();
    expect(handlers.onMonthKey).not.toHaveBeenCalled();
  });

  it("hanya hari ini yang bertanda aria-current=date", () => {
    setup();
    const current = screen.getAllByRole("gridcell").filter((c) => c.hasAttribute("aria-current"));
    expect(current.map((c) => [c.textContent, c.getAttribute("aria-current")])).toEqual([["10", "date"]]);
  });
});
