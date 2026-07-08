const HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  Connection: "keep-alive",
  "Upgrade-Insecure-Requests": "1",
};

export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { ...HEADERS, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

function authCookieHeader(): Record<string, string> {
  const sessionId = process.env.SCREENER_SESSION_ID;
  const csrfToken = process.env.SCREENER_CSRF_TOKEN;
  if (!sessionId) return {};
  const cookie = csrfToken
    ? `sessionid=${sessionId}; csrftoken=${csrfToken}`
    : `sessionid=${sessionId}`;
  return { Cookie: cookie };
}

export async function fetchHtml(url: string, authenticated = false): Promise<string> {
  const headers = authenticated
    ? { ...HEADERS, ...authCookieHeader() }
    : HEADERS;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}
