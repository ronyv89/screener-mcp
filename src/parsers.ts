import * as cheerio from "cheerio";

export function parseTable(
  $: cheerio.CheerioAPI,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tableEl: any
): Record<string, string>[] {
  const colHeaders: string[] = [];
  const rows: Record<string, string>[] = [];

  $(tableEl)
    .find("thead tr th")
    .each((_, th) => {
      colHeaders.push($(th).text().trim());
    });

  $(tableEl)
    .find("tbody tr")
    .each((_, tr) => {
      const row: Record<string, string> = {};
      $(tr)
        .find("td")
        .each((i, td) => {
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
