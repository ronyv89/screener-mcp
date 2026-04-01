/**
 * Tests the error path of src/index.ts (main() rejects → process.exit(1)).
 * Separate file so index.ts runs fresh with a different mock setup.
 */
import { jest, describe, it, expect } from "@jest/globals";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const connectError = new Error("transport failed");
const mockConnect = jest
  .fn<() => Promise<void>>()
  .mockRejectedValue(connectError);
const mockCreateServer = jest.fn(() => ({ connect: mockConnect }));
const MockStdioServerTransport = jest.fn();

jest.unstable_mockModule("../server.js", () => ({
  createServer: mockCreateServer,
  TOOLS: [],
}));

jest.unstable_mockModule("@modelcontextprotocol/sdk/server/stdio.js", () => ({
  StdioServerTransport: MockStdioServerTransport,
}));

const mockConsoleError = jest
  .spyOn(console, "error")
  .mockImplementation(() => {});

const mockProcessExit = jest
  .spyOn(process, "exit")
  .mockImplementation((() => {}) as typeof process.exit);

// ─── Import triggers main() ───────────────────────────────────────────────────

await import("../index.js");

// Give the rejected promise's .catch() handler time to run
await new Promise<void>((resolve) => setImmediate(resolve));

// ─── Assertions ───────────────────────────────────────────────────────────────

describe("index – error path", () => {
  it("logs the fatal error to stderr", () => {
    expect(mockConsoleError).toHaveBeenCalledWith("Fatal error:", connectError);
  });

  it("exits the process with code 1", () => {
    expect(mockProcessExit).toHaveBeenCalledWith(1);
  });
});
