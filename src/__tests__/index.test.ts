/**
 * Tests the happy path of src/index.ts.
 * Each Jest test file gets its own module registry, so index.ts is fresh here.
 */
import { jest, describe, it, expect } from "@jest/globals";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockConnect = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
const mockCreateServer = jest.fn(() => ({ connect: mockConnect }));
const MockStdioServerTransport = jest.fn();

jest.unstable_mockModule("../server.js", () => ({
  createServer: mockCreateServer,
  TOOLS: [],
}));

jest.unstable_mockModule(
  "@modelcontextprotocol/sdk/server/stdio.js",
  () => ({
    StdioServerTransport: MockStdioServerTransport,
  })
);

// Suppress the startup log
const mockConsoleError = jest
  .spyOn(console, "error")
  .mockImplementation(() => {});

// ─── Import triggers main() ───────────────────────────────────────────────────

await import("../index.js");

// Give the async main() time to complete
await new Promise<void>((resolve) => setImmediate(resolve));

// ─── Assertions ───────────────────────────────────────────────────────────────

describe("index – success path", () => {
  it("creates the MCP server", () => {
    expect(mockCreateServer).toHaveBeenCalledTimes(1);
  });

  it("instantiates StdioServerTransport", () => {
    expect(MockStdioServerTransport).toHaveBeenCalledTimes(1);
  });

  it("connects the server to the transport", () => {
    expect(mockConnect).toHaveBeenCalledTimes(1);
    expect(mockConnect).toHaveBeenCalledWith(
      expect.any(MockStdioServerTransport)
    );
  });

  it("logs the startup message to stderr", () => {
    expect(mockConsoleError).toHaveBeenCalledWith(
      "Screener MCP server running on stdio"
    );
  });
});
