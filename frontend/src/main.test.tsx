import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("titik masuk", () => {
  it("memasang halaman kalender di #root dengan tanggal pratinjau", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await act(async () => void (await import("./main")));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Maret 2027");
    expect(document.getElementById("root")!.querySelector("main")).not.toBeNull();
  });
});
