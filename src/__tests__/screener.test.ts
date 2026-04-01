import { jest, describe, it, expect, beforeEach } from "@jest/globals";

const mockFetchJson = jest.fn<(url: string) => Promise<unknown>>();
const mockFetchHtml = jest.fn<(url: string) => Promise<string>>();

jest.unstable_mockModule("../http.js", () => ({
  fetchJson: mockFetchJson,
  fetchHtml: mockFetchHtml,
}));

const { searchCompany, getCompanyData, BASE_URL } = await import(
  "../screener.js"
);

// ─── HTML fixtures ────────────────────────────────────────────────────────────

const FULL_HTML = `
<html><body>
  <h1 class="margin-0">Reliance Industries</h1>
  <div id="company-profile"><p>Oil and gas conglomerate.</p></div>
  <a href="https://bseindia.com/something">500325</a>
  <a href="https://nseindia.com/something">RELIANCE</a>

  <ul id="top-ratios">
    <li><span class="name">Market Cap</span><span class="value">1500000 Cr.</span></li>
    <li><span class="name">P/E</span><span class="value">25.3</span></li>
  </ul>

  <div id="quarters">
    <table>
      <thead><tr><th>Quarter</th><th>Revenue</th></tr></thead>
      <tbody><tr><td>Sep 2023</td><td>220000</td></tr></tbody>
    </table>
  </div>

  <div id="profit-loss">
    <table>
      <thead><tr><th>Year</th><th>Revenue</th></tr></thead>
      <tbody><tr><td>Mar 2023</td><td>800000</td></tr></tbody>
    </table>
  </div>

  <div id="balance-sheet">
    <table>
      <thead><tr><th>Year</th><th>Total Assets</th></tr></thead>
      <tbody><tr><td>Mar 2023</td><td>1000000</td></tr></tbody>
    </table>
  </div>

  <div id="cash-flow">
    <table>
      <thead><tr><th>Year</th><th>Operating CF</th></tr></thead>
      <tbody><tr><td>Mar 2023</td><td>50000</td></tr></tbody>
    </table>
  </div>

  <div id="shareholding">
    <table>
      <thead><tr><th>Holder</th><th>%</th></tr></thead>
      <tbody><tr><td>FII</td><td>25%</td></tr></tbody>
    </table>
  </div>

  <div id="peers-table">
    <table>
      <thead><tr><th>Company</th><th>P/E</th></tr></thead>
      <tbody><tr><td>TCS</td><td>30</td></tr></tbody>
    </table>
  </div>
</body></html>`;

const EMPTY_HTML = "<html><body></body></html>";

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockFetchJson.mockReset();
  mockFetchHtml.mockReset();
});

describe("BASE_URL", () => {
  it("points to screener.in", () => {
    expect(BASE_URL).toBe("https://www.screener.in");
  });
});

describe("searchCompany", () => {
  it("calls fetchJson with the encoded query and returns results", async () => {
    const mockResults = [{ id: 1, name: "Reliance Industries", url: "/company/RELIANCE/" }];
    mockFetchJson.mockResolvedValueOnce(mockResults);

    const results = await searchCompany("Reliance");

    expect(mockFetchJson).toHaveBeenCalledWith(
      `${BASE_URL}/api/company/search/?q=Reliance&v=3`
    );
    expect(results).toEqual(mockResults);
  });

  it("URL-encodes special characters in the query", async () => {
    mockFetchJson.mockResolvedValueOnce([]);
    await searchCompany("Tata Steel Ltd");
    expect(mockFetchJson).toHaveBeenCalledWith(
      expect.stringContaining("Tata%20Steel%20Ltd")
    );
  });
});

describe("getCompanyData", () => {
  it("fetches standalone URL and parses all sections when HTML is full", async () => {
    mockFetchHtml.mockResolvedValueOnce(FULL_HTML);

    const data = await getCompanyData("RELIANCE", false);

    expect(mockFetchHtml).toHaveBeenCalledWith(
      `${BASE_URL}/company/RELIANCE/`
    );
    expect(data.symbol).toBe("RELIANCE");
    expect(data.consolidated).toBe(false);
    expect(data.name).toBe("Reliance Industries");
    expect(data.about).toBe("Oil and gas conglomerate.");
    expect(data.bse).toBe("500325");
    expect(data.nse).toBe("RELIANCE");
    expect(data.ratios).toEqual({ "Market Cap": "1500000 Cr.", "P/E": "25.3" });
    expect(data.quarterlyResults).toEqual([{ Quarter: "Sep 2023", Revenue: "220000" }]);
    expect(data.profitLoss).toEqual([{ Year: "Mar 2023", Revenue: "800000" }]);
    expect(data.balanceSheet).toEqual([{ Year: "Mar 2023", "Total Assets": "1000000" }]);
    expect(data.cashFlow).toEqual([{ Year: "Mar 2023", "Operating CF": "50000" }]);
    expect(data.shareholding).toEqual([{ Holder: "FII", "%": "25%" }]);
    expect(data.peers).toEqual([{ Company: "TCS", "P/E": "30" }]);
  });

  it("returns empty arrays for all sections when HTML has no matching elements", async () => {
    mockFetchHtml.mockResolvedValueOnce(EMPTY_HTML);

    const data = await getCompanyData("tcs", false);

    expect(data.symbol).toBe("TCS");
    expect(data.name).toBe("");
    expect(data.quarterlyResults).toEqual([]);
    expect(data.profitLoss).toEqual([]);
    expect(data.balanceSheet).toEqual([]);
    expect(data.cashFlow).toEqual([]);
    expect(data.shareholding).toEqual([]);
    expect(data.peers).toEqual([]);
  });

  it("fetches the consolidated URL when consolidated=true", async () => {
    mockFetchHtml.mockResolvedValueOnce(EMPTY_HTML);

    await getCompanyData("INFY", true);

    expect(mockFetchHtml).toHaveBeenCalledWith(
      `${BASE_URL}/company/INFY/consolidated/`
    );
  });
});
