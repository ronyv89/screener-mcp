import { jest, describe, it, expect, beforeAll, beforeEach } from "@jest/globals";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockSearchCompany = jest.fn<() => Promise<unknown>>();
const mockGetCompanyData = jest.fn<() => Promise<unknown>>();
const mockRunScreen = jest.fn<() => Promise<unknown>>();

// Capture request handlers registered by createServer() in insertion order:
//   handlers[0] → ListToolsRequestSchema handler
//   handlers[1] → CallToolRequestSchema handler
const handlers: Array<(req: Record<string, unknown>) => Promise<unknown>> = [];

jest.unstable_mockModule("@modelcontextprotocol/sdk/server/index.js", () => ({
  Server: jest.fn().mockImplementation(() => ({
    setRequestHandler: (
      _schema: unknown,
      handler: (req: Record<string, unknown>) => Promise<unknown>
    ) => {
      handlers.push(handler);
    },
  })),
}));

jest.unstable_mockModule("../screener.js", () => ({
  searchCompany: mockSearchCompany,
  getCompanyData: mockGetCompanyData,
  runScreen: mockRunScreen,
}));

const { createServer, TOOLS } = await import("../server.js");

// ─── Helpers ─────────────────────────────────────────────────────────────────

function callTool(name: string, args: Record<string, unknown> = {}) {
  return handlers[1]({ params: { name, arguments: args } });
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeAll(() => {
  createServer();
});

beforeEach(() => {
  mockSearchCompany.mockReset();
  mockGetCompanyData.mockReset();
  mockRunScreen.mockReset();
});

// ─── TOOLS list ──────────────────────────────────────────────────────────────

describe("TOOLS", () => {
  it("exports three tool definitions", () => {
    const names = TOOLS.map((t) => t.name);
    expect(names).toEqual(["search_company", "get_company_data", "run_screen"]);
  });
});

// ─── ListTools handler ────────────────────────────────────────────────────────

describe("ListTools handler", () => {
  it("returns the TOOLS array", async () => {
    const result = await handlers[0]({});
    expect(result).toEqual({ tools: TOOLS });
  });
});

// ─── CallTool handler – individual tools ─────────────────────────────────────

describe("search_company", () => {
  it("returns JSON-serialised results", async () => {
    const mockResults = [{ id: 1, name: "TCS", url: "/company/TCS/" }];
    mockSearchCompany.mockResolvedValueOnce(mockResults);

    const result = (await callTool("search_company", { query: "TCS" })) as {
      content: { type: string; text: string }[];
    };

    expect(mockSearchCompany).toHaveBeenCalledWith("TCS");
    expect(result.content[0].type).toBe("text");
    expect(JSON.parse(result.content[0].text)).toEqual(mockResults);
  });
});

describe("get_company_data", () => {
  const mockData = {
    symbol: "RELIANCE",
    consolidated: false,
    name: "Reliance",
    about: "An Indian conglomerate",
    bse: "500325",
    nse: "RELIANCE",
    ratios: { "P/E": "25" },
    quarterlyResults: [{ Quarter: "Sep 2023", Revenue: "200000" }],
    profitLoss: [],
    balanceSheet: [],
    cashFlow: [],
    shareholding: [],
    peers: [],
  };

  it("calls getCompanyData with standalone=false by default", async () => {
    mockGetCompanyData.mockResolvedValueOnce(mockData);

    await callTool("get_company_data", { symbol: "RELIANCE" });

    expect(mockGetCompanyData).toHaveBeenCalledWith("RELIANCE", false);
  });

  it("forwards the consolidated flag", async () => {
    mockGetCompanyData.mockResolvedValueOnce({ ...mockData, consolidated: true });

    await callTool("get_company_data", { symbol: "RELIANCE", consolidated: true });

    expect(mockGetCompanyData).toHaveBeenCalledWith("RELIANCE", true);
  });

  it("returns all fields when fields is omitted", async () => {
    mockGetCompanyData.mockResolvedValueOnce(mockData);

    const result = (await callTool("get_company_data", { symbol: "RELIANCE" })) as {
      content: { text: string }[];
    };

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toHaveProperty("ratios");
    expect(parsed).toHaveProperty("quarterlyResults");
    expect(parsed).toHaveProperty("profitLoss");
    expect(parsed).toHaveProperty("balanceSheet");
    expect(parsed).toHaveProperty("cashFlow");
    expect(parsed).toHaveProperty("shareholding");
    expect(parsed).toHaveProperty("peers");
  });

  it("returns only requested fields when fields is provided", async () => {
    mockGetCompanyData.mockResolvedValueOnce(mockData);

    const result = (await callTool("get_company_data", {
      symbol: "RELIANCE",
      fields: ["ratios"],
    })) as { content: { text: string }[] };

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toHaveProperty("ratios");
    expect(parsed).not.toHaveProperty("quarterlyResults");
    expect(parsed).not.toHaveProperty("profitLoss");
    expect(parsed).not.toHaveProperty("peers");
    expect(parsed.ratios).toEqual({ "P/E": "25" });
  });

  it("returns multiple requested fields", async () => {
    mockGetCompanyData.mockResolvedValueOnce(mockData);

    const result = (await callTool("get_company_data", {
      symbol: "RELIANCE",
      fields: ["ratios", "peers"],
    })) as { content: { text: string }[] };

    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toHaveProperty("ratios");
    expect(parsed).toHaveProperty("peers");
    expect(parsed).not.toHaveProperty("quarterlyResults");
  });

  it("uses compact JSON (no indentation)", async () => {
    mockGetCompanyData.mockResolvedValueOnce(mockData);

    const result = (await callTool("get_company_data", {
      symbol: "RELIANCE",
      fields: ["ratios"],
    })) as { content: { text: string }[] };

    expect(result.content[0].text).not.toMatch(/\n/);
  });
});

describe("run_screen", () => {
  const mockResult = {
    query: "Market Capitalization > 500",
    page: 1,
    columns: ["Name", "CMP Rs.", "P/E"],
    rows: [{ Name: "TCS", "CMP Rs.": "3500", "P/E": "28" }],
    hasNextPage: false,
  };

  it("forwards query and default page to runScreen", async () => {
    mockRunScreen.mockResolvedValueOnce(mockResult);

    await callTool("run_screen", { query: "Market Capitalization > 500" });

    expect(mockRunScreen).toHaveBeenCalledWith("Market Capitalization > 500", 1);
  });

  it("forwards an explicit page number", async () => {
    mockRunScreen.mockResolvedValueOnce({ ...mockResult, page: 2 });

    await callTool("run_screen", { query: "Market Capitalization > 500", page: 2 });

    expect(mockRunScreen).toHaveBeenCalledWith("Market Capitalization > 500", 2);
  });

  it("returns JSON-serialised screen results", async () => {
    mockRunScreen.mockResolvedValueOnce(mockResult);

    const result = (await callTool("run_screen", {
      query: "Market Capitalization > 500",
    })) as { content: { type: string; text: string }[] };

    expect(result.content[0].type).toBe("text");
    expect(JSON.parse(result.content[0].text)).toEqual(mockResult);
  });

  it("surfaces auth errors as isError=true", async () => {
    mockRunScreen.mockRejectedValueOnce(new Error("SCREENER_SESSION_ID is not set."));

    const result = (await callTool("run_screen", {
      query: "Market Capitalization > 500",
    })) as { content: { text: string }[]; isError: boolean };

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Error: SCREENER_SESSION_ID is not set.");
  });
});

// ─── Error handling ───────────────────────────────────────────────────────────

describe("CallTool error handling", () => {
  it("catches an Error instance and returns isError=true", async () => {
    mockSearchCompany.mockRejectedValueOnce(new Error("network failure"));

    const result = (await callTool("search_company", { query: "X" })) as {
      content: { text: string }[];
      isError: boolean;
    };

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Error: network failure");
  });

  it("catches a non-Error thrown value and converts it with String()", async () => {
    mockSearchCompany.mockRejectedValueOnce("timeout");

    const result = (await callTool("search_company", { query: "X" })) as {
      content: { text: string }[];
      isError: boolean;
    };

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("Error: timeout");
  });

  it("throws on an unknown tool name", async () => {
    const result = (await callTool("unknown_tool")) as {
      content: { text: string }[];
      isError: boolean;
    };

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Unknown tool: unknown_tool");
  });
});
