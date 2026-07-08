import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { searchCompany, getCompanyData, runScreen, CompanyData } from "./screener.js";

type Field = "ratios" | "quarterly_results" | "profit_loss" | "balance_sheet" | "cash_flow" | "shareholding" | "peers";

const ALL_FIELDS: Field[] = ["ratios", "quarterly_results", "profit_loss", "balance_sheet", "cash_flow", "shareholding", "peers"];

export const TOOLS: Tool[] = [
  {
    name: "search_company",
    description:
      "Search for Indian listed companies on screener.in by name or ticker symbol. Returns a list of matching companies with their URLs.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Company name or NSE/BSE ticker symbol to search for",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_company_data",
    description:
      "Fetch financial data for a company from screener.in. Use the 'fields' parameter to request only what you need and reduce response size. Available fields: ratios, quarterly_results, profit_loss, balance_sheet, cash_flow, shareholding, peers. Omit 'fields' to get all.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: {
          type: "string",
          description: "NSE/BSE ticker symbol (e.g. RELIANCE, TCS, INFY)",
        },
        consolidated: {
          type: "boolean",
          description:
            "Whether to fetch consolidated financials (default: false for standalone)",
          default: false,
        },
        fields: {
          type: "array",
          items: {
            type: "string",
            enum: ALL_FIELDS,
          },
          description:
            "Subset of fields to return. Omit for all fields.",
        },
      },
      required: ["symbol"],
    },
  },
  {
    name: "run_screen",
    description:
      "Run a custom multi-criteria stock screen on screener.in using their query syntax, e.g. " +
      "'Market Capitalization > 500 AND Return on equity > 15 AND Price to Earning < 20 AND Sales growth 3Years > 10'. " +
      "Requires an authenticated screener.in session: the SCREENER_SESSION_ID environment variable must be set to the " +
      "'sessionid' cookie value from a logged-in screener.in browser session. Returns matching companies with whatever " +
      "columns screener.in displays for that query, and whether more pages of results exist.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "screener.in query syntax combining criteria with AND, e.g. 'Market Capitalization > 500 AND Return on capital employed > 20'",
        },
        page: {
          type: "number",
          description: "Page number of results to fetch (default 1)",
          default: 1,
        },
      },
      required: ["query"],
    },
  },
];

function pickFields(data: CompanyData, fields: Field[]): Record<string, unknown> {
  const result: Record<string, unknown> = {
    symbol: data.symbol,
    name: data.name,
    consolidated: data.consolidated,
  };
  for (const field of fields) {
    switch (field) {
      case "ratios": result.ratios = data.ratios; break;
      case "quarterly_results": result.quarterlyResults = data.quarterlyResults; break;
      case "profit_loss": result.profitLoss = data.profitLoss; break;
      case "balance_sheet": result.balanceSheet = data.balanceSheet; break;
      case "cash_flow": result.cashFlow = data.cashFlow; break;
      case "shareholding": result.shareholding = data.shareholding; break;
      case "peers": result.peers = data.peers; break;
    }
  }
  return result;
}

export function createServer(): Server {
  const server = new Server(
    { name: "screener-mcp", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case "search_company": {
          const { query } = args as { query: string };
          const results = await searchCompany(query);
          return {
            content: [{ type: "text", text: JSON.stringify(results) }],
          };
        }

        case "get_company_data": {
          const { symbol, consolidated = false, fields } = args as {
            symbol: string;
            consolidated?: boolean;
            fields?: Field[];
          };
          const data = await getCompanyData(symbol, consolidated);
          const selectedFields = fields && fields.length > 0 ? fields : ALL_FIELDS;
          return {
            content: [{ type: "text", text: JSON.stringify(pickFields(data, selectedFields)) }],
          };
        }

        case "run_screen": {
          const { query, page = 1 } = args as { query: string; page?: number };
          const result = await runScreen(query, page);
          return {
            content: [{ type: "text", text: JSON.stringify(result) }],
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  });

  return server;
}
