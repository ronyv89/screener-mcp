# screener-mcp

An MCP (Model Context Protocol) server that provides financial data for Indian listed companies from [screener.in](https://www.screener.in). Use it with Claude Desktop or any MCP-compatible client to query stock fundamentals, financial statements, and peer comparisons directly in your AI conversations.

## Features

- Search companies by name or ticker symbol
- Fetch financial data (P&L, balance sheet, cash flow, ratios, peers, shareholding)
- Supports both consolidated and standalone financials
- Request only the fields you need to keep responses concise
- Results cached for 5 minutes — repeated calls for the same company are instant
- No API key required — uses screener.in's public data

## Tools

| Tool | Description |
|------|-------------|
| `search_company` | Search for a company by name or ticker |
| `get_company_data` | Financial data for a company. Use the optional `fields` parameter to fetch only what you need |
| `run_screen` | Run a custom multi-criteria screen (e.g. `PE < 15 AND Sales growth 3Years > 20`) using screener.in's query syntax. **Requires authentication** — see below. |

### `get_company_data` fields

Pass a `fields` array to limit the response to only the sections you need:

| Field | Description |
|-------|-------------|
| `ratios` | Key financial ratios (Market Cap, P/E, P/B, ROE, ROCE, etc.) |
| `quarterly_results` | Quarterly revenue, profit, and EPS |
| `profit_loss` | Annual profit & loss statement |
| `balance_sheet` | Annual balance sheet |
| `cash_flow` | Annual cash flow statement |
| `shareholding` | Promoter / FII / DII shareholding pattern |
| `peers` | Peer comparison table |

Omit `fields` to fetch all sections at once.

### `run_screen` — authentication

screener.in's preset screens are public, but running an arbitrary custom query (e.g. combining PE, sales growth, ROCE, etc.) requires a logged-in session. To use `run_screen`:

1. Log in at [screener.in](https://www.screener.in) in your browser.
2. Open DevTools → Application (Chrome) / Storage (Firefox) → Cookies → `https://www.screener.in`.
3. Copy the value of the `sessionid` cookie.
4. Set it as the `SCREENER_SESSION_ID` environment variable for this MCP server (see config examples below). `SCREENER_CSRF_TOKEN` (the `csrftoken` cookie) is optional but can be set the same way.

This cookie is your live login session — treat it like a password. It typically expires after a couple of weeks, at which point `run_screen` will return an authentication error and you'll need to repeat the steps above.

## Prerequisites

- Node.js 18+
- npm

## Installation

```bash
git clone <repo-url>
cd screener-mcp
npm install
npm run build
```

## Usage with Claude Desktop

Add the following to your Claude Desktop config file:

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`  
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "screener": {
      "command": "node",
      "args": ["/absolute/path/to/screener-mcp/dist/index.js"],
      "env": {
        "SCREENER_SESSION_ID": "your-sessionid-cookie-value",
        "SCREENER_CSRF_TOKEN": "your-csrftoken-cookie-value"
      }
    }
  }
}
```

The `env` block is only needed for `run_screen` (custom multi-criteria screens) — see [Authentication](#run_screen--authentication) above. Omit it if you only need `search_company` / `get_company_data`.

Restart Claude Desktop after saving the config.

## Usage with Claude Code

Run this command after building (replace the path with where you cloned the repo):

```bash
claude mcp add screener -- node "/absolute/path/to/screener-mcp/dist/index.js"
```

Add `--scope user` to make it available in all projects:

```bash
claude mcp add --scope user screener -- node "/absolute/path/to/screener-mcp/dist/index.js"
```

To enable `run_screen`, pass the session cookie as an environment variable with `-e`:

```bash
claude mcp add --scope user screener -e SCREENER_SESSION_ID=your-sessionid-cookie-value -- node "/absolute/path/to/screener-mcp/dist/index.js"
```

## Development

```bash
# Run in development mode (no build step needed)
npm run dev

# Build for production
npm run build

# Run production build
npm start
```

## Tech Stack

- **TypeScript** with ES2022 modules
- **[@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk)** — MCP server framework
- **[cheerio](https://cheerio.js.org/)** — HTML parsing / web scraping
- Native `fetch` for HTTP requests

## Example Prompts

Once configured, you can ask Claude things like:

- "What are the key financial ratios for Reliance Industries?"
- "Show me the quarterly results for TCS"
- "Compare HDFC Bank with its peers"
- "Get the balance sheet for Infosys for the last 5 years"
- "Search for companies with the name 'Tata'"

## Notes

- Data is scraped from screener.in's public pages — no login required for most data
- Results depend on screener.in's availability and HTML structure
- Financial data is sourced from BSE/NSE filings as aggregated by screener.in
