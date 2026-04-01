import { describe, it, expect, jest, afterEach } from "@jest/globals";
import { fetchJson, fetchHtml } from "../http.js";

const mockFetch = jest.fn<() => Promise<Partial<Response>>>();
global.fetch = mockFetch as unknown as typeof fetch;

afterEach(() => {
  mockFetch.mockReset();
});

describe("fetchJson", () => {
  it("returns parsed JSON on a successful response", async () => {
    const payload = [{ id: 1, name: "TCS" }];
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => payload,
    });

    const result = await fetchJson<typeof payload>("https://example.com/api");

    expect(result).toEqual(payload);
    expect(mockFetch).toHaveBeenCalledWith("https://example.com/api", {
      headers: expect.objectContaining({ Accept: "application/json" }),
    });
  });

  it("throws with the HTTP status on a non-ok response", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404 });

    await expect(
      fetchJson("https://example.com/api")
    ).rejects.toThrow("HTTP 404 for https://example.com/api");
  });
});

describe("fetchHtml", () => {
  it("returns the response text on a successful response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => "<html><body>Hello</body></html>",
    });

    const result = await fetchHtml("https://example.com");

    expect(result).toBe("<html><body>Hello</body></html>");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://example.com",
      expect.objectContaining({ headers: expect.any(Object) })
    );
  });

  it("throws with the HTTP status on a non-ok response", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });

    await expect(
      fetchHtml("https://example.com")
    ).rejects.toThrow("HTTP 500 for https://example.com");
  });
});
