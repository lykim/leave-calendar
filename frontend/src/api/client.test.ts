import { afterEach, describe, expect, it, vi } from "vitest";
import { createAndroidClient, createWebClient } from "./client";

const ok = () => Promise.resolve(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
const query = { params: { query: { month: "2027-03" } } };

afterEach(() => vi.unstubAllGlobals());

describe("client", () => {
  it("web: tanpa baseUrl memakai path relatif satu origin dan cookie same-origin", async () => {
    // Request di Node menolak URL relatif; peramban menyelesaikannya terhadap origin halaman.
    const Native = Request;
    vi.stubGlobal(
      "Request",
      class extends Native {
        constructor(url: string, init?: RequestInit) {
          super(new URL(url, "http://asal.test"), init);
        }
      },
    );
    const fetch = vi.fn<(request: Request) => Promise<Response>>(ok);
    await createWebClient({ fetch }).GET("/me/calendar/official", query);
    const [request] = fetch.mock.calls[0];
    expect(request.url).toBe("http://asal.test/me/calendar/official?month=2027-03");
    expect(request.credentials).toBe("same-origin");
  });

  it("Android: memakai transport native tanpa cookie", async () => {
    const transport = vi.fn<(request: Request) => Promise<Response>>(ok);
    const client = createAndroidClient({ baseUrl: "https://api.test", transport });
    await client.GET("/me/calendar/official", query);
    const [request] = transport.mock.calls[0];
    expect(request.url).toBe("https://api.test/me/calendar/official?month=2027-03");
    expect(request.credentials).toBe("omit");
  });
});
