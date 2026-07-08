import * as cheerio from "cheerio";

export function parseTable(
  $: cheerio.CheerioAPI,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tableEl: any
): Record<string, string>[] {
  const colHeaders: string[] = [];
  const rows: Record<string, string>[] = [];

  // Most tables use <thead><tr><th>, but screener.in's screen-results table
  // puts its header <tr> (all <th>, no <td>) as the first row of <tbody>.
  // Treat the first all-<th> row anywhere in the table as the header row.
  $(tableEl)
    .find("tr")
    .each((_, tr) => {
      const $tr = $(tr);
      const thCells = $tr.find("th");
      const tdCells = $tr.find("td");

      if (colHeaders.length === 0 && thCells.length > 0 && tdCells.length === 0) {
        thCells.each((_, th) => {
          colHeaders.push($(th).text().replace(/\s+/g, " ").trim());
        });
        return;
      }

      if (tdCells.length === 0) return;

      const row: Record<string, string> = {};
      tdCells.each((i, td) => {
        const key = colHeaders[i] ?? `col_${i}`;
        row[key] = $(td).text().replace(/\s+/g, " ").trim();
      });
      if (Object.keys(row).length > 0) rows.push(row);
    });

  return rows;
}

export function parseRatios($: cheerio.CheerioAPI): Record<string, string> {
  const ratios: Record<string, string> = {};
  $("ul.flex-column li, #top-ratios li").each((_, el) => {
    const name = $(el).find(".name, span.name").first().text().replace(/\s+/g, " ").trim();
    const value = $(el).find(".value, span.value").first().text().replace(/\s+/g, " ").trim();
    if (name && value) ratios[name] = value;
  });
  return ratios;
}

export function parsePeers($: cheerio.CheerioAPI): Record<string, string>[] {
  const table = ($("#peers table, #peers-table table, table#peers-table")[0]);
  if (!table) return [];
  return parseTable($, table);
}

export function parseShareholding(
  $: cheerio.CheerioAPI
): Record<string, string>[] {
  const section = $("#shareholding");
  if (!section.length) return [];
  const table = section.find("table")[0];
  if (!table) return [];
  return parseTable($, table);
}

export function findScreenResultsTable($: cheerio.CheerioAPI) {
  return $("#result_table table, table#result_table, table.data-table")[0];
}

export function isLoginWall($: cheerio.CheerioAPI): boolean {
  return (
    $("table").length === 0 &&
    ($('input[name="password"]').length > 0 ||
      $('input[name="password1"]').length > 0)
  );
}

export function hasNextScreenPage($: cheerio.CheerioAPI): boolean {
  return (
    $(".pagination a, a[rel='next']")
      .filter((_, el) => $(el).text().trim().toLowerCase() === "next")
      .length > 0
  );
}
