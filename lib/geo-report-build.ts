import 'server-only';
import { randomInt } from 'node:crypto';

// Builds the full GEO report: runs the Layer-B scan, runs the Share-of-Model
// measurement, derives the addressable off-site sources and the IAB "4 Ps"
// roll-up, and returns a single GeoReport object. This object is the exact
// contract the hosted page (/r/<token>) renders, so the shape must stay stable.

import { normalizeUrl, scanSite } from './geo-scan';
import { loadHistory, appendHistory, loadSession, saveSession } from './geo-report-store';
import {
  computeShareOfModel,
  mergeShareOfModel,
  inferCategory,
  listConfiguredEngineIds,
  suggestNextQuestions,
  type ShareOfModelResult,
} from './share-of-model';
import { buildIsraeliPresence, type IsraeliPresence } from './israeli-geo';
import {
  measureSubQueryCoverage,
  fetchSitemapPages,
  mapSubQueriesToPages,
  type SubQueryCoverage,
  type PageGap,
} from './geo-subqueries';
import { buildGeoPlan, draftAnswerPassages, type GeoPlan } from './geo-plan';
import type { BusinessType } from './geo-types';
import { isInstitutionalHost, isMembershipOrgHost, registrableDomain } from './ai-visibility';
import { auditAeo, type AeoReport } from './aeo-audit';
import { fetchSearchConsoleData, type SearchConsoleData } from './geo-gsc';
import { scoreGeoMethods, type GeoMethodsReport } from './geo-methods';
import { auditEntity, type EntityReport } from './entity/audit';

/** A single Layer-B signal, flattened out of its scan category for the report. */
export interface GeoReportSignal {
  key: string;
  label: string;
  status: 'pass' | 'partial' | 'fail';
  detail: string;
  fix?: string;
  /** The scan category this signal belongs to (foundation | structured | ai). */
  category: string;
}

/** An off-site source the AI engines cited that the business can go win. */
export interface AddressableSource {
  domain: string;
  engines: string[];
  /** Short Hebrew next-step, e.g. "לשפר נוכחות ב-example.com". */
  action: string;
}

/** IAB "4 Ps" of AI visibility, each a 0-100 roll-up. */
export interface Iab4P {
  presence: number;
  prominence: number;
  portrayal: number;
  persuasion: number;
}

/** First-party ChatGPT Business Hub numbers, entered MANUALLY by the operator from the
 *  Hub dashboard (no public Insights API as of 2026-11). This is a DIFFERENT kind of data
 *  from the Share-of-Model checker: OpenAI's own aggregate counts across ALL ChatGPT
 *  conversations, not our prompt-based measurement. Shown side-by-side, never normalized
 *  into one score. A null metric means BLANK (below Hub's unpublished minimum / still
 *  collecting / not reported) — blank is NOT zero. */
export interface OfficialHubData {
  source: 'OpenAI Business Hub';
  /** Reporting window the operator copied from the dashboard. */
  windowDays: 7 | 28;
  /** ISO date (YYYY-MM-DD) the operator pulled the numbers. */
  pullDate: string;
  /** null = blank (is_blank). Never coerce a blank to 0. */
  mentions: number | null;
  profileViews: number | null;
  websiteClicks: number | null;
  /** Aggregated discovery topics (categories ChatGPT grouped, NOT real user questions). */
  discoveryTopics: Array<{ label: string; share?: number }>;
  note?: string;
}

export interface GeoReport {
  v: 1;
  token: string;
  /** Per-report client access code (short, readable). The hosted page is gated: a client
   *  must enter it to view; admins (geo_admin cookie) bypass it. Stored in the report
   *  JSON, which is only served after auth, so it is never exposed to the public. Older
   *  reports have none and stay open (backward compatible). */
  accessCode?: string;
  /** Paying client: the hosted page shows the FULL 90-day plan and hides the sales offer. */
  fullPlan?: boolean;
  generatedAt: string;
  host: string;
  business: { name: string; category?: string; location?: string };
  scan: {
    ladder: number;
    issuesCount: number;
    signals: GeoReportSignal[];
  };
  shareOfModel: ShareOfModelResult;
  /** Plain-language bottom line, written the way we'd explain it: which engines know you,
   *  whether they recommend you, wrong-entity confusion, whether LinkedIn was cited, and
   *  the one next move. Derived from this report's own numbers. */
  bottomLine?: string;
  addressableSources: AddressableSource[];
  /** The client's own external properties the scan detected, each flagged whether the
   *  AI engines already cite it. Empty when the site links to no external profiles. */
  ownedProperties: Array<{ url: string; platform: string; kind?: string; cited: boolean }>;
  iab4p: Iab4P;
  /** Page-level AI-readiness audits (pure fetch, no keys). aeo = discovery/structure/
   *  content checks with a 0-100 score; geoMethods = the Princeton 9 GEO methods on the
   *  page content; entity = Wikidata/Wikipedia entity presence. Any may be absent if the
   *  underlying fetch failed, so the report never breaks on them. */
  aeoAudit?: AeoReport;
  geoMethods?: GeoMethodsReport;
  entityAudit?: EntityReport;
  /** Israeli citation-graph layer. Present on every report; `relevant:false` for non-IL. */
  israeli: IsraeliPresence;
  /** Auto-generated 90-day action plan, derived from this report's own findings. */
  plan: GeoPlan;
  /** LEARNING LOOP: a sharper question set proposed FROM this run's results (real
   *  competitors surfaced, cited sources, which questions the brand did/didn't appear
   *  in). The operator can feed these into the next check for a more accurate measurement.
   *  Best-effort — absent when generation failed or no engine was configured. */
  suggestedQuestions?: string[];
  /** Sub-query COVERAGE: of the real fan-out sub-queries the engines ran, in how many is
   *  the brand actually cited (price/reviews/vs-competitor...). Opt-in (costed extra calls),
   *  so absent unless the operator asked to measure it. */
  subQueryCoverage?: SubQueryCoverage;
  /** Answer-page GAP: sub-queries that have NO page on the site answering them. HTTP-only,
   *  derived from the sitemap. The most pitch-sellable artifact. Absent when no sitemap/queries. */
  subQueryGaps?: PageGap;
  /** First-party ChatGPT Business Hub numbers, manually entered by the operator. Shown
   *  side-by-side with the checker metrics, never merged. Absent when not provided. */
  officialHubData?: OfficialHubData;
  /** Real Google Search data (clicks, impressions, top queries, quick wins) pulled via
   *  the Search Console API. Present only when the client granted our service account
   *  access to their GSC property; absent otherwise — the report never breaks on it. */
  searchConsole?: SearchConsoleData;
  /** Change versus the previous clean check on this brand. Absent on the first check.
   *  Comparable over time because the measurement is stateless and account-free. */
  trend?: {
    previousDate: string;
    previousShareOfModel: number;
    previousLadder: number;
    /** current − previous, in percentage points (Share of Model). */
    shareOfModelDelta: number;
    /** current − previous (technical-readiness ladder). */
    ladderDelta: number;
  };
  /** Incremental-session status: which engines have been measured for this host and
   *  whether all configured engines are now covered. */
  sessionStatus?: {
    measuredEngines: string[];
    totalEngines: string[];
    complete: boolean;
  };
}

export interface BuildReportOptions {
  token: string;
  category?: string;
  /** Operator-chosen business kind. Shapes the question set so a service firm is not
   *  measured with tool-comparison questions it can never appear in. Optional. */
  businessType?: BusinessType;
  /** Founder/team/person names to also treat as brand aliases, so the AI naming the
   *  person counts as the brand appearing. Merged with names the scan auto-detects. */
  people?: string[];
  /** When true, additionally search each person on LinkedIn (per engine). Opt-in. */
  searchPersonLinkedIn?: boolean;
  competitors?: string[];
  /** Service-area cities for a LOCAL business, e.g. ["תל אביב", "רמת גן"]. Localizes
   *  the engines' live web search (the runs rotate across the cities) so a city-bound
   *  business is measured the way searchers across its area see it. All optional:
   *  falls back to the scan's location guess, or a neutral search, when omitted. */
  locations?: string[];
  /** Country for the search localization, free-form or ISO (e.g. "ישראל" / "IL").
   *  Optional; defaults to IL for Israeli sites and otherwise stays unset. */
  country?: string;
  /** When true, spend extra LLM calls to auto-draft answer passages onto the plan.
   *  Opt-in and costed; see draftAnswerPassages in lib/geo-plan.ts. */
  draftPassages?: boolean;
  /** When true, ignore any existing measurement session and start fresh (new questions,
   *  re-measure every engine). Used by the admin's "new report" after a session completed. */
  fresh?: boolean;
  /** Paying client: the report shows the FULL 90-day plan and hides the sales offer. */
  fullPlan?: boolean;
  /** Manually-entered first-party ChatGPT Business Hub numbers, attached to the report
   *  as-is (no normalization). Optional; absent on reports with no Hub access. */
  officialHubData?: OfficialHubData;
  /** FOCUS of the check (see CheckScope). 'business' = measure the whole business in its
   *  field (default; right for a focused business like an accountant). 'domain' = a broad
   *  business measured within ONE vertical (IKEA→kitchens); focusValue is that vertical.
   *  'brand' = measure a specific product / sub-brand by name; focusValue is that name,
   *  which is added as a measured alias so the AI naming it counts. */
  scope?: CheckScope;
  /** The vertical (domain mode) or product/sub-brand name (brand mode). Ignored for 'business'. */
  focusValue?: string;
  /** Opt-in (costed): after the main measurement, run a sub-query COVERAGE pass over the
   *  real fan-out sub-queries the engines ran (one cheap engine call per sub-query, capped).
   *  Off by default so the standard report cost is unchanged. The page-gap map is always
   *  computed when sub-queries exist (HTTP-only, no API cost). */
  measureSubQueries?: boolean;
  /** STAGE-2 of the two-stage check: the operator-reviewed question set (produced by
   *  generateReviewQuestions and edited/approved in the admin). When present, the report
   *  measures EXACTLY these questions instead of auto-generating a fresh set — the fix for
   *  checks where the generated questions missed (Home Center). Forces a fresh run so the
   *  approved questions are what gets measured, not a cached session's older set. */
  fixedQuestions?: string[];
}

function clamp100(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

const bareHost = (h: string) => h.replace(/^www\./, '').toLowerCase();

// share-of-model.ts is owned by another module and its surface is still settling.
// We read the richer fields (citedSources, per-engine sentiment/accuracy) through
// narrow structural casts so this file compiles whether or not they are present
// yet, and lights up automatically once they land, without importing unstable types.
type CitedSourceLike = { domain?: string; url?: string; engines?: unknown };
type EngineExtras = {
  sentiment?: unknown;
  accuracy?: { checked?: unknown; correct?: unknown } | unknown;
};

function readCitedSources(som: ShareOfModelResult): CitedSourceLike[] {
  const maybe = (som as { citedSources?: unknown }).citedSources;
  return Array.isArray(maybe) ? (maybe as CitedSourceLike[]) : [];
}

/** Pull a hostname out of a domain or full URL string. */
function toDomain(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;
  try {
    const u = s.includes('://') ? new URL(s) : new URL(`https://${s}`);
    return bareHost(u.hostname);
  } catch {
    return null;
  }
}

/** Build the addressable off-site sources: third-party domains the AI cited,
 *  excluding the business's own host, each with a short Hebrew action. */
function deriveAddressableSources(
  som: ShareOfModelResult,
  host: string,
): AddressableSource[] {
  const own = bareHost(host);
  // Competitor domains must NOT appear as "improve your presence on X": you can't get
  // published on a rival's site, so that advice reads as nonsense (real client feedback).
  const competitorDomains = new Set(
    (som.competitorStandings ?? [])
      .map((c) => toDomain(c.name))
      .filter((d): d is string => !!d),
  );
  const byDomain = new Map<string, Set<string>>();
  for (const src of readCitedSources(som)) {
    const domain = toDomain(src.domain || src.url || '');
    if (!domain || domain === own || domain.endsWith(`.${own}`)) continue;
    // Skip government / academic / military sources: you cannot realistically "improve
    // your presence" on gov.uk or nist.gov, so recommending it is noise, not an action.
    if (isInstitutionalHost(domain)) continue;
    // Skip competitors — "advertise on your rival's site" is not an action.
    if (competitorDomains.has(domain)) continue;
    const engines = Array.isArray(src.engines)
      ? src.engines.filter((e): e is string => typeof e === 'string')
      : [];
    const cur = byDomain.get(domain) ?? new Set<string>();
    for (const e of engines) cur.add(e);
    byDomain.set(domain, cur);
  }
  return [...byDomain.entries()].map(([domain, engines]) => ({
    domain,
    engines: [...engines],
    action: `לשפר נוכחות ב-${domain}`,
  }));
}

/** Cross-reference the client's own detected external properties with the sources the AI
 *  engines cited. An owned link counts as "cited" when any cited-source domain equals the
 *  owned link's hostname or is a subdomain of it. */
function deriveOwnedProperties(
  owned: Array<{ url: string; platform: string; kind?: string }>,
  som: ShareOfModelResult,
): Array<{ url: string; platform: string; kind?: string; cited: boolean }> {
  const citedDomains = readCitedSources(som)
    .map((src) => toDomain(src.domain || src.url || ''))
    .filter((d): d is string => !!d);
  return owned.map((link) => {
    const hostname = toDomain(link.url);
    const cited =
      !!hostname &&
      citedDomains.some((d) => d === hostname || d.endsWith(`.${hostname}`));
    return { url: link.url, platform: link.platform, kind: link.kind, cited };
  });
}

/** Map a brand-sentiment label onto a 0-100 portrayal axis. */
function sentimentScore(s: unknown): number | null {
  switch (s) {
    case 'positive':
      return 100;
    case 'neutral':
      return 60;
    case 'mixed':
      return 40;
    case 'negative':
      return 0;
    default:
      return null; // 'none' / unknown: nothing to portray
  }
}

/** Roll the Share-of-Model numbers up into the IAB "4 Ps", each 0-100. */
function deriveIab4p(som: ShareOfModelResult): Iab4P {
  // Only engines that actually returned data. A failed engine (0 runs, e.g. out of
  // credit) must not count as a measured 0 and drag every axis down.
  const engines = (som.engines ?? []).filter(
    (e) => (e as { measuredRuns?: number }).measuredRuns !== 0,
  );
  const n = engines.length;

  // Presence: how often the brand appears at all (avg appearanceRate), falling
  // back to the overall share-of-model when no per-engine rates exist.
  const presence =
    n > 0
      ? clamp100((engines.reduce((a, e) => a + e.appearanceRate, 0) / n) * 100)
      : clamp100(som.overallShareOfModel);

  // Prominence: from average rank. Position 1 => 100, position 10 => ~0.
  const positioned = engines
    .map((e) => e.avgPosition)
    .filter((p): p is number => typeof p === 'number');
  const prominence =
    positioned.length > 0
      ? clamp100(
          (positioned.reduce((a, p) => a + (1 - (p - 1) / 9), 0) / positioned.length) * 100,
        )
      : 0;

  // Persuasion: how often the brand is actually recommended (top 3).
  const persuasion =
    n > 0
      ? clamp100((engines.reduce((a, e) => a + e.recommendationRate, 0) / n) * 100)
      : 0;

  // Portrayal: how the brand is depicted, from sentiment plus factual accuracy.
  // Each engine contributes a sentiment score and, when facts were checked, an
  // accuracy score. If no engine exposes either, fall back to a neutral blend of
  // presence and persuasion so the axis is never misleading.
  const portrayalParts: number[] = [];
  for (const e of engines) {
    const ex = e as EngineExtras;
    const sent = sentimentScore(ex.sentiment);
    if (sent !== null) portrayalParts.push(sent);
    const acc = ex.accuracy as { checked?: unknown; correct?: unknown } | undefined;
    if (acc && acc.checked === true && typeof acc.correct === 'boolean') {
      portrayalParts.push(acc.correct ? 100 : 0);
    }
  }
  const portrayal =
    portrayalParts.length > 0
      ? clamp100(portrayalParts.reduce((a, p) => a + p, 0) / portrayalParts.length)
      : clamp100((presence + persuasion) / 2);

  return { presence, prominence, portrayal, persuasion };
}

/** Plain-language bottom line, written the way we explain it in person. Derived purely
 *  from the report's own numbers so it never contradicts the cards. */
function buildBottomLine(
  som: ShareOfModelResult,
  ownedProperties: Array<{ platform: string; cited: boolean }>,
): string {
  const measured = som.engines.filter((e) => e.measuredRuns > 0);
  const recognized = measured.filter((e) => e.recognitionState === 'recognized');
  const wrongEntity = measured.filter((e) => e.recognitionState === 'wrong-entity');
  const recommended = som.overallShareOfModel > 0 || measured.some((e) => e.appearanceRate > 0);
  const topComp = som.competitorStandings[0]?.name;
  const linkedinCited = ownedProperties.some((p) => p.platform.startsWith('linkedin') && p.cited);
  const names = (list: typeof measured) => list.map((e) => e.label).join(', ');

  const parts: string[] = [];
  if (recognized.length > 0) {
    parts.push(
      `${names(recognized)} כבר ${recognized.length > 1 ? 'מכירים' : 'מכיר'} אתכם ${recognized.length > 1 ? 'ומתארים' : 'ומתאר'} אתכם נכון` +
        (recommended
          ? ', וגם ממליץ עליכם בחלק מהשאלות.'
          : `, אבל עדיין לא ${recognized.length > 1 ? 'ממליצים' : 'ממליץ'} עליכם כשנשאלים על התחום` +
            (topComp ? ` — שם ה-AI נוקב במתחרים כמו ${topComp}.` : '.')),
    );
  } else {
    parts.push('מנועי ה-AI עדיין לא מכירים אתכם כשמתארים אתכם בשם.');
  }
  if (wrongEntity.length > 0) {
    parts.push(
      `${names(wrongEntity)} אף ${wrongEntity.length > 1 ? 'בלבלו' : 'בלבל'} אתכם עם ישות אחרת בשם דומה — סימן שהשם שלכם גנרי וכדאי לחזק את הזהות הדיגיטלית כדי שלא יבלבלו אתכם.`,
    );
  }
  parts.push(
    linkedinCited
      ? 'הלינקדאין שלכם כבר מצוטט ע"י ה-AI.'
      : 'אף מנוע לא ציטט את הלינקדאין שלכם במדידה הזו — ה-AI הסתמך בעיקר על האתר. חוזק בלינקדאין מול בני אדם לא מתורגם אוטומטית לציטוט ע"י ה-AI.',
  );
  parts.push(
    'המטרה: לעבור מ"מכירים" ל"ממליצים" — באמצעות ציטוטים בוֵב הפתוח (כתבות, מדריכים, דירוגים) וחיזוק הזהות, לא עוד פעילות בלינקדאין בלבד.',
  );
  return parts.join(' ');
}

/** What the check is scoped to. The operator picks this in stage 1 so a broad retailer
 *  isn't measured with scattered "whole business" questions. See BuildReportOptions.scope. */
export type CheckScope = 'business' | 'domain' | 'brand';

/** Apply the operator's check scope to the derived category + aliases. Returns the
 *  effective values plus an optional question-focus note (anti-drift guidance). Shared by
 *  stage 1 (generateReviewQuestions) and the full report so they stay identical. */
function resolveCheckScope(
  scope: CheckScope | undefined,
  focusValue: string | undefined,
  category: string | undefined,
  aliases: string[],
): { category: string | undefined; aliases: string[]; questionFocus?: string } {
  const focus = focusValue?.trim();
  if (!focus || !scope || scope === 'business') return { category, aliases };
  if (scope === 'domain') {
    // Narrow the measured domain to the chosen vertical, and tell the generator to stay in it.
    return { category: focus, aliases, questionFocus: focus };
  }
  // brand: measure a specific product / sub-brand by name. Add it as a PRIMARY alias so the
  // AI naming it counts as an appearance; questions stay category-level (the name is never
  // planted in a question). The category is left as-is (operator can narrow it separately).
  const has = aliases.some((a) => a.toLowerCase() === focus.toLowerCase());
  return { category, aliases: has ? aliases : [focus, ...aliases] };
}

/** Result of stage 1 of the two-stage check: the proposed question set plus the context
 *  the operator needs to judge it (what the machine thinks the business/category is). */
export interface ReviewQuestions {
  /** The business name the scan guessed — so the operator confirms we scanned the right site. */
  businessName: string;
  /** The category the machine inferred and will measure against (the usual culprit when
   *  questions come out wrong — a too-broad category yields generic questions). */
  category: string;
  /** Human display location woven into the questions. */
  location: string;
  /** The proposed, critiqued question set for the operator to review/edit before the run. */
  questions: string[];
}

/**
 * STAGE 1 of the two-stage check. Scans the site, infers the business/category exactly as
 * the full report would, and generates the (critiqued) question set WITHOUT running the
 * expensive multi-engine measurement. The operator reviews/edits these in the admin, then
 * calls buildGeoReport with opts.fixedQuestions = the approved set. This is the fix for
 * checks where the auto-generated questions missed the real buyer intent (Home Center):
 * you see and correct the questions before paying for the full run.
 */
export async function generateReviewQuestions(
  url: string,
  opts: Pick<
    BuildReportOptions,
    'category' | 'businessType' | 'people' | 'competitors' | 'locations' | 'country' | 'scope' | 'focusValue'
  >,
): Promise<ReviewQuestions> {
  const norm = normalizeUrl(url);
  if (!norm) throw new Error('invalid_url');
  const { host } = norm;
  const scan = await scanSite(norm.url);
  const category =
    opts.category?.trim() ||
    (await inferCategory(scan.business.name, host, scan.content)) ||
    scan.business.category ||
    '';
  const cities = (opts.locations ?? []).map((c) => c.trim()).filter(Boolean);
  const country = opts.country?.trim() || undefined;
  const displayLocation =
    cities.length > 0 ? cities.join(', ') : country || scan.business.location || '';
  const manualPeople = (opts.people ?? []).map((p) => p.trim()).filter((p) => p.length >= 2);
  const aliasSeen = new Set<string>();
  const aliases: string[] = [];
  for (const a of [...(scan.business.aliases ?? []), ...manualPeople]) {
    const key = a.toLowerCase();
    if (aliasSeen.has(key)) continue;
    aliasSeen.add(key);
    aliases.push(a);
  }
  const scoped = resolveCheckScope(opts.scope, opts.focusValue, category, aliases);
  const business = {
    ...scan.business,
    category: scoped.category,
    location: displayLocation,
    businessType: opts.businessType,
    aliases: scoped.aliases.length > 0 ? scoped.aliases : undefined,
  };
  const result = await computeShareOfModel(business, host, {
    competitorsSeed: opts.competitors,
    location: { country, cities },
    questionsOnly: true,
    questionFocus: scoped.questionFocus,
  });
  return {
    businessName: scan.business.name || host,
    category: scoped.category ?? '',
    location: displayLocation,
    questions: result.questions,
  };
}

export async function buildGeoReport(
  url: string,
  opts: BuildReportOptions,
): Promise<GeoReport> {
  const norm = normalizeUrl(url);
  if (!norm) throw new Error('invalid_url');
  const { host } = norm;

  const scan = await scanSite(norm.url);

  // Business category: a manual override wins; otherwise INFER the real category from
  // the site's content, because the scan's guess is the schema.org @type (often a
  // useless "Person"/"Organization") which made the question generator invent a wrong
  // field and measure the wrong thing. Fall back to the schema guess only if inference
  // fails. Service-area cities + country unlock local measurement.
  let category =
    opts.category?.trim() ||
    (await inferCategory(scan.business.name, host, scan.content)) ||
    scan.business.category;
  const cities = (opts.locations ?? []).map((c) => c.trim()).filter(Boolean);
  const country = opts.country?.trim() || undefined;
  // Human display location for the report hero: the cities, else the country, else
  // whatever the scan guessed.
  const displayLocation =
    cities.length > 0 ? cities.join(', ') : country || scan.business.location;
  // Brand aliases = people the scan found (founder/team) + any the operator typed in
  // (names known to be active on social that the scan can't reach, e.g. LinkedIn).
  const manualPeople = (opts.people ?? []).map((p) => p.trim()).filter((p) => p.length >= 2);
  // Case-insensitive dedup so a scan-found "Bosmat Apple" and a hand-typed "bosmat
  // apple" collapse to one person (first-seen casing wins → the scan's proper case).
  const aliasSeen = new Set<string>();
  const aliases: string[] = [];
  for (const a of [...(scan.business.aliases ?? []), ...manualPeople]) {
    const key = a.toLowerCase();
    if (aliasSeen.has(key)) continue;
    aliasSeen.add(key);
    aliases.push(a);
  }
  const scoped = resolveCheckScope(opts.scope, opts.focusValue, category, aliases);
  // Make the scoped category authoritative so the session key, saved session, facts and
  // business all agree (a domain-focused run must not reuse a whole-business session).
  category = scoped.category;
  const business = {
    ...scan.business,
    category,
    location: displayLocation,
    businessType: opts.businessType,
    aliases: scoped.aliases.length > 0 ? scoped.aliases : undefined,
  };

  // Supply real site facts so the per-engine accuracy/hallucination check can run
  // (compares each engine's brand description to these facts). Kept conservative.
  // Prefer the site's real meta description as facts; fall back to name + category.
  // A substantial description lets the accuracy check actually judge hallucinations;
  // a thin one makes it report "not checked" instead of a false "אי-דיוקים".
  // Source of truth for the per-engine accuracy judge AND the old heuristic fallback.
  // Include the real site content (not just the thin meta description) so the LLM judge
  // can actually verify claims — the thin-meta-only version made the old check bail or
  // falsely cry "חשד להמצאה". Capped so the prompt stays bounded.
  const facts = {
    url: norm.url,
    description: [business.description, business.name, business.category, scan.content?.slice(0, 1600)]
      .filter(Boolean)
      .join('. '),
  };
  // Incremental "session": reuse a fresh (<1 week), same-category session for this
  // host and measure ONLY the engines that failed before, merging into what we have.
  // This is how a report completes across several runs when free-tier engines flake
  // under load — without ever re-measuring (or re-paying for) an engine that returned.
  const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const configuredIds = listConfiguredEngineIds();
  // Operator-approved questions (stage 2) force a fresh run — we must measure exactly the
  // approved set, not reuse a cached session that was generated with the old questions.
  const forceFresh = opts.fresh || (opts.fixedQuestions?.length ?? 0) > 0;
  const prior = forceFresh ? null : await loadSession(host);
  const priorFresh =
    !!prior &&
    prior.category === category &&
    (prior.businessType ?? undefined) === (opts.businessType ?? undefined) &&
    Date.now() - new Date(prior.createdAt).getTime() < SESSION_TTL_MS;

  let shareOfModel: ShareOfModelResult;
  let sessionCreatedAt = new Date().toISOString();
  if (priorFresh && prior) {
    sessionCreatedAt = prior.createdAt;
    // RE-PROCESS the prior measurement from its stored raw answers with CURRENT code, so
    // today's fixes (aliases, denylist, accuracy judge, questions parsing) apply without
    // re-calling the question APIs (only the cheap judge/refine re-run). Sessions saved
    // before raw-answer storage have none → reuse as-is.
    const priorResult =
      prior.result.rawAnswers && Object.keys(prior.result.rawAnswers).length > 0
        ? await computeShareOfModel(business, host, {
            competitorsSeed: opts.competitors,
            facts,
            location: { country, cities },
            fixedQuestions: prior.result.questions,
            precomputedAnswers: prior.result.rawAnswers,
            // Person-LinkedIn is a live probe independent of the cached question
            // answers — run it here so operators can add team names to an existing
            // report without triggering a full re-measurement.
            searchPersonLinkedIn: opts.searchPersonLinkedIn,
          })
        : prior.result;
    const measuredIds = new Set(priorResult.engines.filter((e) => e.measuredRuns > 0).map((e) => e.id));
    const missingIds = configuredIds.filter((id) => !measuredIds.has(id));
    if (missingIds.length === 0) {
      shareOfModel = priorResult;
    } else {
      const fresh = await computeShareOfModel(business, host, {
        competitorsSeed: opts.competitors,
        facts,
        location: { country, cities },
        onlyEngineIds: new Set(missingIds),
        fixedQuestions: priorResult.questions,
        searchPersonLinkedIn: opts.searchPersonLinkedIn,
      });
      shareOfModel = mergeShareOfModel(priorResult, fresh);
    }
  } else {
    shareOfModel = await computeShareOfModel(business, host, {
      competitorsSeed: opts.competitors,
      facts,
      location: { country, cities },
      searchPersonLinkedIn: opts.searchPersonLinkedIn,
      // Stage 2: measure exactly the operator-approved questions, if supplied.
      fixedQuestions:
        opts.fixedQuestions && opts.fixedQuestions.length > 0 ? opts.fixedQuestions : undefined,
      // Focused check (ignored when fixedQuestions is supplied): keep generated questions
      // inside the chosen vertical for a broad business.
      questionFocus: scoped.questionFocus,
    });
  }

  // Retroactive normalization — pure post-processing, NO re-measurement. Re-applies the
  // display-only fixes to the result even when it came from a CACHED session measured
  // before those fixes landed, so the next report is clean without paying to re-run.
  // (Detection fixes — founder aliases, A+B accuracy, Gemini — need the raw answers,
  // which are not stored, so those still require a fresh measurement.) Government /
  // academic / military domains are dropped from the competitor + source lists here:
  // gov.uk had survived in old sessions as competitor #1 with "improve presence on
  // gov.uk". Runs before saveSession so the cleaned lists are also persisted.
  // Domains the operator officially seeded as competitors — these are kept even if
  // they look like an association (.org), because the operator intentionally named them.
  const seededCompetitorDomains = new Set(
    (opts.competitors ?? [])
      .map((c) =>
        registrableDomain(
          String(c)
            .toLowerCase()
            .replace(/^https?:\/\//, '')
            .replace(/^www\./, '')
            .split('/')[0],
        ),
      )
      .filter(Boolean),
  );
  shareOfModel = {
    ...shareOfModel,
    competitorStandings: shareOfModel.competitorStandings.filter((c) => {
      if (isInstitutionalHost(c.name)) return false;
      // Non-profits / professional associations are not commercial competitors unless
      // the operator explicitly seeded them.
      if (isMembershipOrgHost(c.name) && !seededCompetitorDomains.has(registrableDomain(c.name.toLowerCase())))
        return false;
      return true;
    }),
    citedSources: shareOfModel.citedSources.filter((s) => !isInstitutionalHost(s.domain)),
  };

  // Persist the (merged) session for the next partial run.
  await saveSession(host, {
    v: 1,
    createdAt: sessionCreatedAt,
    host,
    category,
    businessType: opts.businessType,
    country,
    cities,
    result: shareOfModel,
  });

  // Session status for the admin: which engines are measured, and is it complete.
  const measuredNow = shareOfModel.engines.filter((e) => e.measuredRuns > 0).map((e) => e.id);
  const sessionStatus = {
    measuredEngines: measuredNow,
    totalEngines: configuredIds,
    complete: configuredIds.length > 0 && configuredIds.every((id) => measuredNow.includes(id)),
  };

  // Israeli citation-graph layer: cross-reference the engines' cited sources with
  // the curated Israeli source graph. Hebrew signal = Hebrew chars in the business's
  // own name/category (the host .co.il case is handled inside detectIsraeliLocale).
  const hebrewSignal = /[֐-׿]/.test(`${business.name ?? ''} ${business.category ?? ''}`);
  const israeli = buildIsraeliPresence({
    host,
    location: business.location,
    hebrewSignal,
    citedSources: readCitedSources(shareOfModel),
  });

  // Flatten every scan signal, tagging it with its source category.
  const signals: GeoReportSignal[] = [];
  for (const cat of scan.categories) {
    for (const s of cat.signals) {
      signals.push({
        key: s.key,
        label: s.label,
        status: s.status,
        detail: s.detail,
        fix: s.fix,
        category: cat.key,
      });
    }
  }

  // Page-level AI-readiness audits (pure fetch, no keys, best-effort). One HTML fetch
  // feeds both the AEO audit and the Princeton GEO-methods scorer; the entity audit
  // hits Wikidata/Wikipedia. All three are wrapped so a failure never breaks the report.
  let pageHtml = '';
  try {
    const r = await fetch(norm.url, {
      headers: { 'user-agent': 'HELIX-GEO/1.0' },
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) pageHtml = await r.text();
  } catch {
    /* leave empty; the audits degrade gracefully */
  }
  const [aeoAudit, entityAudit, searchConsole] = await Promise.all([
    auditAeo(norm.url, pageHtml || undefined).catch(() => undefined),
    auditEntity({ name: business.name, domain: host }).catch(() => undefined),
    fetchSearchConsoleData(host).catch(() => null),
  ]);
  const geoMethods = pageHtml ? scoreGeoMethods(pageHtml, business.category ?? '') : undefined;

  // Build the report object first, then derive the plan from it (buildGeoPlan reads
  // only fields already on the report). The plan field is populated right after.
  // Readable per-report client access code (no ambiguous chars), e.g. "K7P4R9".
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const accessCode = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

  const report: GeoReport = {
    v: 1,
    token: opts.token,
    accessCode,
    fullPlan: opts.fullPlan || undefined,
    generatedAt: new Date().toISOString(),
    host,
    business: {
      name: business.name,
      category: business.category,
      location: business.location,
    },
    scan: {
      ladder: scan.ladder,
      issuesCount: scan.issuesCount,
      signals,
    },
    // Public report: drop the heavy raw answers (kept only in the session, above).
    shareOfModel: { ...shareOfModel, rawAnswers: undefined },
    bottomLine: buildBottomLine(shareOfModel, deriveOwnedProperties(scan.ownedLinks, shareOfModel)),
    addressableSources: deriveAddressableSources(shareOfModel, host),
    ownedProperties: deriveOwnedProperties(scan.ownedLinks, shareOfModel),
    iab4p: deriveIab4p(shareOfModel),
    aeoAudit,
    geoMethods,
    entityAudit,
    israeli,
    plan: { waves: [], note: '' },
    officialHubData: opts.officialHubData,
    searchConsole: searchConsole ?? undefined,
    sessionStatus,
  };
  report.plan = buildGeoPlan(report);

  // Learning loop: propose a sharper question set FROM this run's results (real
  // competitors, cited sources, blind-spot questions) so the next check is more accurate.
  // Best-effort; never breaks the report. Skipped when measuring a fixed set would just
  // echo it back — but we still suggest, since the results differ from the questions.
  try {
    const next = await suggestNextQuestions(business, host, shareOfModel);
    if (next.length > 0) report.suggestedQuestions = next;
  } catch (err) {
    console.error('suggestNextQuestions failed', err);
  }

  // Sub-query intelligence over the REAL fan-out the engines ran (captured in shareOfModel).
  // Page-gap is HTTP-only (always run). Coverage costs one engine call per sub-query, so it
  // is opt-in. Both best-effort; a failure never breaks the report.
  const subQueries = shareOfModel.searchQueries ?? [];
  if (subQueries.length > 0) {
    try {
      const pages = await fetchSitemapPages(host);
      if (pages.length > 0) report.subQueryGaps = mapSubQueriesToPages(subQueries, pages);
    } catch (err) {
      console.error('subQuery page-gap failed', err);
    }
    if (opts.measureSubQueries) {
      try {
        const cov = await measureSubQueryCoverage(subQueries, business, host, {
          ...(country ? { country } : {}),
          ...(cities[0] ? { city: cities[0] } : {}),
        });
        if (cov) report.subQueryCoverage = cov;
      } catch (err) {
        console.error('subQuery coverage failed', err);
      }
    }
  }

  // Optional, paid: auto-draft answer passages onto the plan's wave-2 answer items.
  // Only when explicitly requested, so the default report stays $0 beyond the scan + SoM.
  if (opts.draftPassages) {
    const drafts = await draftAnswerPassages(report.plan, {
      name: business.name,
      category: business.category,
    });
    for (const wave of report.plan.waves) {
      for (const item of wave.items) {
        const d = drafts[item.id];
        if (d) item.draft = d;
      }
    }
  }

  // Trend vs. the previous clean check on this brand, then record this one for next
  // time. Comparable because every check is stateless and account-free, so changes
  // reflect the brand's real movement, not drift in how we measure. Best-effort.
  try {
    const history = await loadHistory(host);
    const prev = history.length > 0 ? history[history.length - 1] : null;
    if (prev) {
      report.trend = {
        previousDate: prev.date,
        previousShareOfModel: prev.shareOfModel,
        previousLadder: prev.ladder,
        shareOfModelDelta:
          Math.round((shareOfModel.overallShareOfModel - prev.shareOfModel) * 10) / 10,
        ladderDelta: scan.ladder - prev.ladder,
      };
    }
    await appendHistory(host, {
      date: report.generatedAt,
      token: report.token,
      shareOfModel: shareOfModel.overallShareOfModel,
      ladder: scan.ladder,
      presenceLabel: shareOfModel.presence?.label,
      rateLow: shareOfModel.presence?.rateLow,
      rateHigh: shareOfModel.presence?.rateHigh,
    });
  } catch (err) {
    console.error('trend tracking failed', err);
  }

  return report;
}
