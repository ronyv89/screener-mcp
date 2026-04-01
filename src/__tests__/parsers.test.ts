import { describe, it, expect } from "@jest/globals";
import * as cheerio from "cheerio";
import {
  parseTable,
  parseRatios,
  parsePeers,
  parseShareholding,
} from "../parsers.js";

// ─── parseTable ──────────────────────────────────────────────────────────────

describe("parseTable", () => {
  it("parses headers and data rows correctly", () => {
    const html = `
      <table>
        <thead><tr><th>Name</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Revenue</td><td>100</td></tr>
          <tr><td>Profit</td><td>20</td></tr>
        </tbody>
      </table>`;
    const $ = cheerio.load(html);
    expect(parseTable($, $("table")[0])).toEqual([
      { Name: "Revenue", Value: "100" },
      { Name: "Profit", Value: "20" },
    ]);
  });

  it("uses col_N fallback when a row has more cells than headers", () => {
    const html = `
      <table>
        <thead><tr><th>A</th></tr></thead>
        <tbody><tr><td>x</td><td>y</td></tr></tbody>
      </table>`;
    const $ = cheerio.load(html);
    expect(parseTable($, $("table")[0])).toEqual([{ A: "x", col_1: "y" }]);
  });

  it("skips rows that have no cells", () => {
    const html = `
      <table>
        <thead><tr><th>A</th></tr></thead>
        <tbody><tr></tr></tbody>
      </table>`;
    const $ = cheerio.load(html);
    expect(parseTable($, $("table")[0])).toEqual([]);
  });

  it("collapses internal whitespace in cell text", () => {
    const html = `
      <table>
        <thead><tr><th>Col</th></tr></thead>
        <tbody><tr><td>  hello   world  </td></tr></tbody>
      </table>`;
    const $ = cheerio.load(html);
    expect(parseTable($, $("table")[0])).toEqual([{ Col: "hello world" }]);
  });
});

// ─── parseRatios ─────────────────────────────────────────────────────────────

describe("parseRatios", () => {
  it("extracts name/value pairs from ul.flex-column list items", () => {
    const html = `
      <ul class="flex-column">
        <li><span class="name">P/E</span><span class="value">22.5</span></li>
        <li><span class="name">ROE</span><span class="value">18%</span></li>
      </ul>`;
    const $ = cheerio.load(html);
    expect(parseRatios($)).toEqual({ "P/E": "22.5", ROE: "18%" });
  });

  it("extracts name/value pairs from #top-ratios list items", () => {
    const html = `
      <ul id="top-ratios">
        <li><span class="name">Market Cap</span><span class="value">5000 Cr.</span></li>
      </ul>`;
    const $ = cheerio.load(html);
    expect(parseRatios($)).toEqual({ "Market Cap": "5000 Cr." });
  });

  it("ignores list items that are missing a name or a value", () => {
    const html = `
      <ul class="flex-column">
        <li><span class="name">OnlyName</span></li>
        <li><span class="value">OnlyValue</span></li>
      </ul>`;
    const $ = cheerio.load(html);
    expect(parseRatios($)).toEqual({});
  });

  it("returns an empty object when no matching elements exist", () => {
    const $ = cheerio.load("<div></div>");
    expect(parseRatios($)).toEqual({});
  });
});

// ─── parsePeers ──────────────────────────────────────────────────────────────

describe("parsePeers", () => {
  it("parses the peers table when present", () => {
    const html = `
      <div id="peers-table">
        <table>
          <thead><tr><th>Company</th><th>P/E</th></tr></thead>
          <tbody><tr><td>TCS</td><td>30</td></tr></tbody>
        </table>
      </div>`;
    const $ = cheerio.load(html);
    expect(parsePeers($)).toEqual([{ Company: "TCS", "P/E": "30" }]);
  });

  it("returns an empty array when the peers table is absent", () => {
    const $ = cheerio.load("<div></div>");
    expect(parsePeers($)).toEqual([]);
  });
});

// ─── parseShareholding ───────────────────────────────────────────────────────

describe("parseShareholding", () => {
  it("parses the shareholding table when present", () => {
    const html = `
      <div id="shareholding">
        <table>
          <thead><tr><th>Holder</th><th>%</th></tr></thead>
          <tbody><tr><td>FII</td><td>25%</td></tr></tbody>
        </table>
      </div>`;
    const $ = cheerio.load(html);
    expect(parseShareholding($)).toEqual([{ Holder: "FII", "%": "25%" }]);
  });

  it("returns an empty array when there is no #shareholding section", () => {
    const $ = cheerio.load("<div></div>");
    expect(parseShareholding($)).toEqual([]);
  });

  it("returns an empty array when #shareholding has no table", () => {
    const $ = cheerio.load(
      '<div id="shareholding"><p>No table here.</p></div>'
    );
    expect(parseShareholding($)).toEqual([]);
  });
});
