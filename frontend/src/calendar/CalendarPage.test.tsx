import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createWebClient } from "../api/client";
import { CalendarPage } from "./CalendarPage";

// Fixture: hanya jadwal sintetis pengguna sendiri, sama dengan contoh kontrak.
const SCHEDULE = { scheduleId: "sch-123", startDate: "2027-02-22", endDate: "2027-03-14" };

type Reply = (month: string) => Response | Promise<Response>;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const month200: Reply = (month) => json(200, { month, items: month === "2027-03" ? [SCHEDULE] : [] });
const unauthenticated: Reply = () => json(401, { code: "UNAUTHENTICATED" });
const disconnected: Reply = () => Promise.reject(new TypeError("Failed to fetch"));

/** Transport tiruan; client bertipe dan komponennya asli. */
function setup(...replies: Reply[]) {
  const requests: Request[] = [];
  const client = createWebClient({
    baseUrl: "http://calendar.test",
    fetch: async (request: Request) => {
      requests.push(request);
      const reply = replies[Math.min(requests.length, replies.length) - 1];
      return reply(new URL(request.url).searchParams.get("month")!);
    },
  });
  render(<CalendarPage client={client} companyToday="2027-03-10" />);
  return { requests, user: userEvent.setup() };
}

const cell = (name: RegExp) => screen.getByRole("gridcell", { name });
const ready = () => screen.findByRole("grid");

afterEach(cleanup);

describe("lima keadaan", () => {
  it("06-A memuat: penanda terbaca, tanpa grid dan detail", () => {
    setup(() => new Promise<Response>(() => {}));
    expect(screen.getByRole("status").textContent).toContain("Memuat jadwal");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("06-B kosong: keterangan kosong tanpa entri palsu", async () => {
    setup((month) => json(200, { month, items: [] }));
    await ready();
    expect(screen.getByRole("status").textContent).toBe("Tidak ada libur resmi pada Maret 2027.");
    expect(screen.queryByRole("gridcell", { name: /Libur resmi/ })).toBeNull();
    expect(screen.queryByText("Libur resmi")).toBeNull();
  });

  it("06-C libur resmi: label status dan detail rentang asli lintas bulan", async () => {
    const { requests } = setup(month200);
    await ready();
    expect(cell(/^Rabu, 10 Maret 2027, hari ini, Libur resmi$/).getAttribute("aria-selected")).toBe("true");
    const detail = screen.getByRole("region");
    expect(within(detail).getByText("Libur resmi")).toBeTruthy();
    expect(detail.textContent).toContain("22 Februari 2027 sampai 14 Maret 2027 (termasuk kedua tanggal)");
    expect(detail.textContent).toContain("Kembali bekerja: Senin, 15 Maret 2027");
    expect(document.body.textContent).not.toContain("sch-123");
    expect(document.body.textContent).not.toMatch(/Kerja|Cuti/);
    expect(requests[0].url).toBe("http://calendar.test/me/calendar/official?month=2027-03");
    expect(requests[0].cache).toBe("no-store");
  });

  it("06-C tanggal di luar rentang tidak dilabeli apa pun", async () => {
    const { user } = setup(month200);
    await ready();
    await user.click(cell(/^Senin, 15 Maret 2027$/));
    expect(screen.getByRole("region").textContent).toContain("Tidak ada libur resmi pada tanggal ini.");
    expect(screen.getByRole("region").textContent).not.toContain("Februari");
  });

  it("06-D akses ditolak: rincian sebelumnya hilang dari DOM", async () => {
    const { user } = setup(month200, unauthenticated);
    await ready();
    await user.click(screen.getByRole("button", { name: /Bulan berikutnya/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("Akses ditolak");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Februari|Libur resmi/);
  });

  it("06-E koneksi terputus: coba lagi meminta bulan yang sama", async () => {
    const { requests, user } = setup(disconnected, month200);
    expect((await screen.findByRole("alert")).textContent).toContain("Koneksi terputus");
    expect(screen.queryByRole("grid")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    await ready();
    expect(requests).toHaveLength(2);
    expect(requests[1].url).toBe(requests[0].url);
  });

  it("06-E peramban melaporkan offline: jadwal dibuang", async () => {
    setup(month200);
    await ready();
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(screen.getByRole("alert").textContent).toContain("Koneksi terputus");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("kembali dari latar belakang memuat ulang sebelum menampilkan", async () => {
    const { requests } = setup(month200, unauthenticated);
    await ready();
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.queryByRole("grid")).toBeNull();
    await screen.findByRole("alert");
    expect(requests).toHaveLength(2);
  });

  it("jawaban usang dari bulan sebelumnya diabaikan", async () => {
    let release!: (response: Response) => void;
    const slow: Reply = () => new Promise<Response>((resolve) => (release = resolve));
    const { user } = setup(slow, month200);
    await user.click(screen.getByRole("button", { name: /Bulan berikutnya/ }));
    await ready();
    await act(async () => release(json(401, { code: "UNAUTHENTICATED" })));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("April 2027");
  });
});

const failures: [string, Reply][] = [
  ["400", () => json(400, { code: "INVALID_MONTH" })],
  ["404", () => json(404, { code: "NOT_FOUND" })],
  ["500 tanpa isi JSON", () => new Response("Internal Server Error", { status: 500 })],
  ["200 bukan JSON", () => new Response("<html>", { status: 200, headers: { "content-type": "application/json" } })],
  ["200 tanpa items", (month) => json(200, { month })],
  ["item tanpa tanggal", (month) => json(200, { month, items: [{ scheduleId: "x" }] })],
  ["tanggal mustahil", (month) => json(200, { month, items: [{ ...SCHEDULE, endDate: "2027-13-99" }] })],
  ["data bulan lain", () => json(200, { month: "2027-02", items: [SCHEDULE] })],
];

describe("klasifikasi kegagalan", () => {
  it.each(failures)("%s: gagal memuat, bukan koneksi terputus, tanpa jadwal", async (_name, reply) => {
    const { requests, user } = setup(reply, month200);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Gagal memuat");
    expect(alert.textContent).not.toContain("Koneksi terputus");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    await ready();
    expect(requests).toHaveLength(2);
  });

  it("403 adalah akses ditolak", async () => {
    setup(() => json(403, { code: "FORBIDDEN" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Akses ditolak");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offline membatalkan permintaan yang masih berjalan", async () => {
    let release!: (response: Response) => void;
    setup(() => new Promise<Response>((resolve) => (release = resolve)));
    await waitFor(() => expect(release).toBeTypeOf("function"));
    act(() => void window.dispatchEvent(new Event("offline")));
    await act(async () => release(json(200, { month: "2027-03", items: [SCHEDULE] })));
    expect(screen.getByRole("alert").textContent).toContain("Koneksi terputus");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("akses ditolak mengosongkan pilihan tanggal", async () => {
    const { user } = setup(month200, unauthenticated, month200);
    await ready();
    await user.click(cell(/^Senin, 15 Maret 2027$/));
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await screen.findByRole("alert");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await ready();
    expect(screen.getByRole("region").textContent).toContain("Pilih tanggal untuk melihat rincian.");
    expect(screen.getAllByRole("gridcell").filter((c) => c.getAttribute("aria-selected") === "true")).toHaveLength(0);
  });
});

describe("pembaca layar", () => {
  it("tiap tanggal dibaca sekali: angka disembunyikan karena sel sudah berlabel", async () => {
    setup(month200);
    await ready();
    expect(cell(/^Senin, 1 Maret 2027/).querySelector('[aria-hidden="true"]')?.textContent).toBe("1");
  });

  it("kepala kolom dibaca dengan nama hari lengkap", async () => {
    setup(month200);
    await ready();
    expect(screen.getByRole("columnheader", { name: "Senin" }).textContent).toBe("Sen");
  });
});

describe("ujung pita", () => {
  it("hanya tanggal awal dan akhir libur yang ditandai", async () => {
    setup((month) => json(200, { month, items: [{ ...SCHEDULE, startDate: "2027-03-03" }] }));
    await ready();
    const marked = (kelas: string) =>
      screen.getAllByRole("gridcell").filter((c) => c.classList.contains(kelas)).map((c) => c.textContent);
    expect(marked("is-start")).toEqual(["3"]);
    expect(marked("is-end")).toEqual(["14"]);
  });
});

describe("fokus sesudah memuat ulang", () => {
  const label = () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent;
  const echo: Reply = (month) => json(200, { month, items: [] });
  const resume = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));

  async function pageDown(...replies: Reply[]) {
    const context = setup(...replies);
    await ready();
    act(() => cell(/10 Maret/).focus());
    await context.user.keyboard("{PageDown}");
    return context;
  }

  it("sesudah Page Down, muat ulang tidak merebut fokus dari tombol bulan", async () => {
    await pageDown(echo);
    await waitFor(() => expect(label()).toContain("10 April"));
    const next = screen.getByRole("button", { name: /Bulan berikutnya/ });
    act(() => next.focus());
    resume();
    await ready();
    expect(document.activeElement).toBe(next);
  });

  it("fokus yang dipindah pengguna selagi memuat tidak direbut", async () => {
    let release!: (response: Response) => void;
    await pageDown(echo, () => new Promise<Response>((resolve) => (release = resolve)));
    await waitFor(() => expect(release).toBeTypeOf("function"));
    const previous = screen.getByRole("button", { name: /Bulan sebelumnya/ });
    act(() => previous.focus());
    await act(async () => release(json(200, { month: "2027-04", items: [] })));
    await ready();
    expect(document.activeElement).toBe(previous);
  });

  it("Page Down yang gagal memindah fokus ke Coba lagi, lalu ke grid bila berhasil", async () => {
    const down: Reply = () => json(500, {});
    const { user } = await pageDown(echo, down, down, echo);
    const retry = () => screen.findByRole("button", { name: "Coba lagi" });
    const first = await retry();
    await waitFor(() => expect(document.activeElement).toBe(first));
    await user.keyboard("{Enter}");
    await waitFor(async () => expect(document.activeElement).toBe(await retry()));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(label()).toContain("10 April"));
  });
});

describe("navigasi keyboard", () => {
  const focused = () => document.activeElement?.getAttribute("aria-label");

  async function focusGrid() {
    const context = setup(month200);
    await ready();
    await context.user.tab();
    await context.user.tab();
    await context.user.tab();
    return context;
  }

  it("urutan Tab: dua tombol bulan lalu satu sel grid", async () => {
    await focusGrid();
    expect(focused()).toContain("10 Maret 2027");
    expect(screen.getAllByRole("gridcell").filter((c) => c.tabIndex === 0)).toHaveLength(1);
  });

  it("panah, Home dan End", async () => {
    const { user } = await focusGrid();
    await user.keyboard("{ArrowRight}");
    expect(focused()).toContain("11 Maret");
    await user.keyboard("{ArrowDown}");
    expect(focused()).toContain("18 Maret");
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(focused()).toContain("10 Maret");
    await user.keyboard("{Home}");
    expect(focused()).toContain("8 Maret");
    await user.keyboard("{End}");
    expect(focused()).toContain("14 Maret");
  });

  it("berhenti di tepi bulan", async () => {
    const { user } = await focusGrid();
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(focused()).toContain("3 Maret");
    await user.keyboard("{Home}{ArrowLeft}");
    expect(focused()).toContain("1 Maret");
  });

  it("Enter dan Spasi memilih tanggal; fokus tetap", async () => {
    const { user } = await focusGrid();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(cell(/17 Maret/).getAttribute("aria-selected")).toBe("true");
    expect(focused()).toContain("17 Maret");
    expect(screen.getByRole("region").textContent).toContain("Rabu, 17 Maret 2027");
    await user.keyboard("{ArrowRight} ");
    expect(cell(/18 Maret/).getAttribute("aria-selected")).toBe("true");
  });

  it("Page Down pindah bulan dan fokus kembali ke grid", async () => {
    const { user } = await focusGrid();
    await user.keyboard("{PageDown}");
    await waitFor(() => expect(focused()).toContain("10 April 2027"));
  });

  it("tombol bulan mempertahankan fokus dan bulan tanpa hari ini belum memilih", async () => {
    const { user } = setup(month200);
    await ready();
    const next = screen.getByRole("button", { name: "Bulan berikutnya, April 2027" });
    await user.click(next);
    await ready();
    expect(document.activeElement).toBe(next);
    expect(screen.getByRole("region").textContent).toContain("Pilih tanggal untuk melihat rincian.");
  });
});
