import 'server-only';

// Google Search Console data for a GEO report, via a service account.
// The client grants the service-account email Viewer/Full access on their
// Search Console property; from then on every report pulls real Google data
// (clicks, impressions, top queries) next to the AI-citation measurement.
//
// Degrades gracefully like the rest of the report: no env key, no access to
// the property, or any API error -> returns null and the section is absent.

import { createSign } from 'node:crypto';

export interface SearchConsoleQueryRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface SearchConsoleData {
  /** The GSC property the data came from, e.g. "sc-domain:example.co.il". */
  siteUrl: string;
  /** Date windows (GSC data lags ~2 days, so windows are shifted). */
  range: { startDate: string; endDate: string };
  totals: { clicks: number; impressions: number; ctr: number; position: number };
  prevTotals?: { clicks: number; impressions: number; ctr: number; position: number };
  topQueries: SearchConsoleQueryRow[];
  /** Queries already surfacing on page 1-3 with weak CTR — the content quick wins. */
  quickWins: SearchConsoleQueryRow[];
}

type SaKey = { client_email: string; private_key: string };

function loadKey(): SaKey | null {
  const b64 = process.env.GSC_SA_KEY_B64;
  if (!b64) return null;
  try {
    const key = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    if (!key.client_email || !key.private_key) return null;
    return key;
  } catch {
    return null;
  }
}

/** The service-account email a client must add on their Search Console property.
 *  Shown in the admin UI so the operator can copy it into onboarding messages. */
export function searchConsoleServiceEmail(): string | null {
  return loadKey()?.client_email ?? null;
}

let cachedToken: { token: string; until: number } | null = null;

async function accessToken(key: SaKey): Promise<string | null> {
  if (cachedToken && Date.now() < cachedToken.until) return cachedToken.token;
  const now = Math.floor(Date.now() / 1000);
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/webmasters.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  let jwt: string;
  try {
    jwt = `${unsigned}.${signer.sign(key.private_key, 'base64url')}`;
  } catch {
    return null;
  }
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) return null;
    cachedToken = { token: json.access_token, until: Date.now() + 50 * 60 * 1000 };
    return json.access_token;
  } catch {
    return null;
  }
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

async function saQuery(
  token: string,
  siteUrl: string,
  body: Record<string, unknown>,
): Promise<Array<{ keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }> | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!res.ok) return null; // 403 = no access on this property, 404 = no such property
    const json = (await res.json()) as {
      rows?: Array<{ keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }>;
    };
    return json.rows ?? [];
  } catch {
    return null;
  }
}

/** Which GSC property this domain maps to, if the service account can see it. */
async function resolveSiteUrl(token: string, domain: string): Promise<string | null> {
  const bare = domain.replace(/^www\./, '');
  const candidates = [
    `sc-domain:${bare}`,
    `https://${bare}/`,
    `https://www.${bare}/`,
  ];
  for (const siteUrl of candidates) {
    const probe = await saQuery(token, siteUrl, {
      startDate: iso(daysAgo(10)),
      endDate: iso(daysAgo(3)),
      rowLimit: 1,
    });
    if (probe !== null) return siteUrl;
  }
  return null;
}

/** Pull Search Console data for the report. Null = no key / no access / error. */
export async function fetchSearchConsoleData(domain: string): Promise<SearchConsoleData | null> {
  const key = loadKey();
  if (!key) return null;
  const token = await accessToken(key);
  if (!token) return null;
  const siteUrl = await resolveSiteUrl(token, domain);
  if (!siteUrl) return null;

  const range = { startDate: iso(daysAgo(30)), endDate: iso(daysAgo(3)) };
  const prevRange = { startDate: iso(daysAgo(58)), endDate: iso(daysAgo(31)) };

  const [totalsRows, prevRows, queryRows] = await Promise.all([
    saQuery(token, siteUrl, { ...range, dimensions: [] }),
    saQuery(token, siteUrl, { ...prevRange, dimensions: [] }),
    saQuery(token, siteUrl, { ...range, dimensions: ['query'], rowLimit: 100 }),
  ]);
  if (totalsRows === null) return null;

  const tot = (rows: typeof totalsRows | null) => {
    const r = rows?.[0];
    return r
      ? { clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position }
      : { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  };

  const toRow = (r: NonNullable<typeof queryRows>[number]): SearchConsoleQueryRow => ({
    query: r.keys?.[0] ?? '',
    clicks: r.clicks,
    impressions: r.impressions,
    ctr: r.ctr,
    position: r.position,
  });

  const all = (queryRows ?? []).map(toRow).filter(q => q.query);
  const topQueries = [...all].sort((a, b) => b.impressions - a.impressions).slice(0, 12);
  const quickWins = all
    .filter(q => q.position >= 4 && q.position <= 25 && q.impressions >= 30 && q.ctr < 0.05)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 8);

  return {
    siteUrl,
    range,
    totals: tot(totalsRows),
    prevTotals: prevRows ? tot(prevRows) : undefined,
    topQueries,
    quickWins,
  };
}
