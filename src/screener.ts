import * as cheerio from "cheerio";
import { fetchJson, fetchHtml } from "./http.js";
import {
  parseRatios,
  parsePeers,
  parseShareholding,
  parseTable,
  findScreenResultsTable,
  isLoginWall,
  hasNextScreenPage,
} from "./parsers.js";

export const BASE_URL = "https://www.screener.in";

const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry {
  data: CompanyData;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

export interface SearchResult {
  id: number;
  name: string;
  url: string;
}

export interface ScreenResult {
  query: string;
  page: number;
  columns: string[];
  rows: Record<string, string>[];
  hasNextPage: boolean;
}

export async function runScreen(
  query: string,
  page = 1
): Promise<ScreenResult> {
  if (!process.env.SCREENER_SESSION_ID) {
    throw new Error(
      "SCREENER_SESSION_ID is not set. Custom multi-criteria screens require an authenticated screener.in session. " +
        "Log in at screener.in in your browser, copy the 'sessionid' cookie value, and set it as the SCREENER_SESSION_ID " +
        "environment variable for this MCP server (SCREENER_CSRF_TOKEN is optional)."
    );
  }

  const url = `${BASE_URL}/screen/raw/?query=${encodeURIComponent(query)}&page=${page}`;
  const html = await fetchHtml(url, true);
  const $ = cheerio.load(html);

  if (isLoginWall($)) {
    throw new Error(
      "screener.in returned a login page instead of results. Your SCREENER_SESSION_ID cookie is likely expired or invalid " +
        "— log in at screener.in again and update the environment variable with the fresh 'sessionid' cookie value."
    );
  }

  const table = findScreenResultsTable($);
  if (!table) {
    throw new Error(
      `No results table found for query: "${query}". The query syntax may be invalid, or it matched zero companies.`
    );
  }

  const rows = parseTable($, table);
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const hasNextPage = hasNextScreenPage($);

  return { query, page, columns, rows, hasNextPage };
}

export interface CompanyData {
  symbol: string;
  consolidated: boolean;
  name: string;
  about: string;
  bse: string;
  nse: string;
  ratios: Record<string, string>;
  quarterlyResults: Record<string, string>[];
  profitLoss: Record<string, string>[];
  balanceSheet: Record<string, string>[];
  cashFlow: Record<string, string>[];
  shareholding: Record<string, string>[];
  peers: Record<string, string>[];
}

export async function searchCompany(query: string): Promise<SearchResult[]> {
  const url = `${BASE_URL}/api/company/search/?q=${encodeURIComponent(query)}&v=3`;
  return fetchJson<SearchResult[]>(url);
}

export async function getCompanyData(
  symbol: string,
  consolidated: boolean
): Promise<CompanyData> {
  const cacheKey = `${symbol.toUpperCase()}:${consolidated}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  const path = consolidated
    ? `/company/${symbol}/consolidated/`
    : `/company/${symbol}/`;
  const html = await fetchHtml(`${BASE_URL}${path}`);
  const $ = cheerio.load(html);

  const name = $("h1.margin-0, h1.shrink-text").first().text().trim();
  const about = $(".about p, #company-profile p, .about-section p").first().text().replace(/\s+/g, " ").trim();
  const bse = $('a[href*="bseindia"]').first().text().replace(/\s+/g, " ").trim().replace(/^BSE:\s*/i, "");
  const nse = $('a[href*="nseindia"]').first().text().replace(/\s+/g, " ").trim().replace(/^NSE:\s*/i, "");

  const ratios = parseRatios($);

  const quarterlyResults = (() => {
    const t = $("#quarters table")[0];
    return t ? parseTable($, t) : [];
  })();

  const profitLoss = (() => {
    const t = $("#profit-loss table")[0];
    return t ? parseTable($, t) : [];
  })();

  const balanceSheet = (() => {
    const t = $("#balance-sheet table")[0];
    return t ? parseTable($, t) : [];
  })();

  const cashFlow = (() => {
    const t = $("#cash-flow table")[0];
    return t ? parseTable($, t) : [];
  })();

  const shareholding = parseShareholding($);
  const peers = parsePeers($);

  const data: CompanyData = {
    symbol: symbol.toUpperCase(),
    consolidated,
    name,
    about,
    bse,
    nse,
    ratios,
    quarterlyResults,
    profitLoss,
    balanceSheet,
    cashFlow,
    shareholding,
    peers,
  };

  cache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
  return data;
}
