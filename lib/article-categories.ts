// Single source of truth for the blog taxonomy.
// One clean set of categories, and one map from article slug to the categories
// it belongs to (primary first). This supersedes the free-text `category` field
// on each article in articles-data.ts, so the blog filter, the article badge,
// the Learn Hub, and the glossary all speak the same language, no second system.
//
// An article may belong to more than one category on purpose: an e-commerce
// piece that is also a marketing piece shows up under both filters.

export type CategorySlug =
  | 'ai'
  | 'ai-security'
  | 'geo'
  | 'chatgpt-ads'
  | 'whatsapp-insurance'
  | 'marketing'
  | 'sales'
  | 'ecommerce'
  | 'data'
  | 'ops'
  | 'strategy';

export interface Category {
  slug: CategorySlug;
  label: string;
}

// Display order for the filter chips (and the glossary index).
export const CATEGORIES: Category[] = [
  { slug: 'ai', label: 'בינה מלאכותית וסוכנים' },
  { slug: 'ai-security', label: 'אבטחת מידע ב-AI' },
  { slug: 'geo', label: 'קידום ב-AI (GEO)' },
  { slug: 'chatgpt-ads', label: 'פרסום ב-ChatGPT' },
  { slug: 'whatsapp-insurance', label: 'וואטסאפ לסוכני ביטוח' },
  { slug: 'marketing', label: 'שיווק וצמיחה' },
  { slug: 'sales', label: 'מכירות ולקוחות' },
  { slug: 'ecommerce', label: 'איקומרס' },
  { slug: 'data', label: 'ניתוח נתונים ו-BI' },
  { slug: 'ops', label: 'תפעול ופרודוקטיביות' },
  { slug: 'strategy', label: 'אסטרטגיה וצמיחה עסקית' },
];

const LABEL: Record<CategorySlug, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.slug, c.label]),
) as Record<CategorySlug, string>;

export const labelOf = (slug: CategorySlug): string => LABEL[slug];

// Article slug -> its categories, primary first. Primary drives the card badge
// and the Learn Hub spoke meta; every entry drives which filter chips show it.
export const ARTICLE_CATS: Record<string, CategorySlug[]> = {
  // סוכני AI לעסקים (hub-and-spoke) — פילר + 7 ספוקים
  'ai-agents-for-business-guide': ['ai'],
  'ai-agent-vs-chatbot': ['ai'],
  'ai-agent-cost-israel': ['ai'],
  'ai-sales-agent-lead-follow-up': ['ai', 'sales'],
  'ai-customer-service-agent': ['ai', 'sales'],
  'how-to-deploy-ai-agent-business': ['ai'],
  'ai-agent-roi': ['ai'],
  'ai-agent-risks-guardrails': ['ai', 'ai-security'],

  // אבטחת מידע ב-AI (hub-and-spoke) — פילר + 7 ספוקים
  'ai-data-security-guide': ['ai-security', 'ai'],
  'ai-data-traffic-light-model': ['ai-security', 'ai'],
  'what-to-share-with-chatgpt': ['ai-security', 'ai'],
  'shadow-ai-at-work': ['ai-security', 'ai'],
  'ai-chatbot-privacy-settings': ['ai-security', 'ai'],
  'ai-privacy-law-amendment-13': ['ai-security', 'strategy'],
  'ai-usage-policy-template': ['ai-security', 'ops'],
  'data-anonymization-for-ai': ['ai-security', 'ai'],
  // שיווק לסטארטאפים / בחירת ערוצים
  'best-social-network-for-saas': ['marketing', 'strategy'],
  // GEO / AEO content cluster
  'what-is-aeo': ['geo', 'marketing'],
  'how-to-appear-in-chatgpt': ['geo', 'marketing'],
  'geo-pricing-israel': ['geo', 'marketing'],
  'rank-1-ai-citation': ['geo', 'marketing'],
  'ai-citable-content': ['geo', 'marketing'],
  'schema-for-ai': ['geo', 'marketing'],
  'mentions-over-links': ['geo', 'marketing'],
  'share-of-answer': ['geo', 'marketing'],
  'ai-hallucinations-brand': ['geo', 'marketing'],
  'geo-for-professionals': ['geo', 'sales'],
  'llms-txt': ['geo', 'marketing'],
  'geo-small-business': ['geo', 'marketing'],
  // פרסום ב-ChatGPT (hub-and-spoke, גם תחת שיווק) — פילר + 7 ספוקים
  'chatgpt-ads-israel': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-cost': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-setup': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-context-hints': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-vs-google-meta': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-privacy-targeting': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-benchmarks': ['chatgpt-ads', 'marketing'],
  'chatgpt-ads-vs-geo-organic': ['chatgpt-ads', 'marketing'],

  // וואטסאפ לסוכני ביטוח (hub-and-spoke, גם מכירות)
  'whatsapp-automation-insurance-agents': ['whatsapp-insurance', 'sales'],
  'whatsapp-instant-lead-response-insurance': ['whatsapp-insurance', 'sales'],
  'whatsapp-policy-renewal-automation': ['whatsapp-insurance', 'sales'],
  'whatsapp-vs-sms-email-insurance': ['whatsapp-insurance', 'sales'],
  'whatsapp-business-messaging-regulation-israel': ['whatsapp-insurance', 'sales'],
  'whatsapp-crm-integration-insurance': ['whatsapp-insurance', 'sales'],
  'whatsapp-automations-insurance-checklist': ['whatsapp-insurance', 'sales'],
  'whatsapp-automation-cost-insurance': ['whatsapp-insurance', 'sales'],
  'whatsapp-cross-sell-insurance': ['whatsapp-insurance', 'sales'],
  'ai-chatbot-insurance-agent': ['whatsapp-insurance', 'sales'],

  // מכירות ולקוחות (כתבות פנייה קרה ומכירות שלא סווגו)
  'pitch-slap-linkedin-cold-outreach': ['sales'],
  'anum-vs-bant-lead-qualification': ['sales'],
  'israel-spam-law-30a-b2b': ['sales'],
  'sales-pipeline-math': ['sales'],
  'five-step-cold-call-script': ['sales'],
  'spin-selling-discovery-questions': ['sales'],
  'eight-touches-rule-outreach': ['sales'],
  'cold-outreach-statistics': ['sales'],
  'linkedin-buying-signals': ['sales'],
  'cold-email-signals': ['sales'],

  // אסטרטגיה וצמיחה עסקית (כתבות אסטרטגיה שלא סווגו)
  'vrino-real-competitive-advantage': ['strategy'],
  'strategic-groups-map': ['strategy'],
  'blue-ocean-strategy-small-business': ['strategy'],
  'swot-lever-soft-belly': ['strategy'],
  'everyone-says-the-same-porter': ['strategy'],

  // בינה מלאכותית וסוכנים
  'capability-engineering-era': ['ai'],
  'ai-skills-vs-rag-finetuning-mcp': ['ai'],
  'why-ai-teams-rot': ['ai'],
  'how-to-work-with-claude': ['ai'],
  'agent-symphony-hallucinations': ['ai'],
  'helix-chief-agent': ['ai'],
  'agentic-ai-layer': ['ai'],
  'ai-marketing-tools': ['ai'],
  'ai-agents-bd': ['ai'],
  'ai-content-human': ['ai'],
  'hebrew-ocr': ['ai'],

  // שיווק וצמיחה (חלקם גם איקומרס)
  'viral-waitlist': ['marketing'],
  'purchase-intent-signals': ['marketing', 'ecommerce'],
  'cookieless-first-party-data': ['marketing', 'ecommerce'],
  'behavioral-automation': ['marketing', 'ecommerce'],
  'geo-vs-seo': ['geo', 'marketing'],
  'ai-overviews-visibility': ['marketing'],
  'llms-txt-schema-guide': ['marketing'],
  'social-media-automation': ['marketing'],
  'social-content-roi': ['marketing'],
  'brand-voice-ai': ['marketing'],
  'conversion-rate-optimization-guide': ['marketing', 'ecommerce'],
  'funnel-drop-off-analysis': ['marketing', 'ecommerce'],
  'retention-vs-acquisition': ['marketing'],
  'referral-loop-viral-growth': ['marketing'],
  'mql-sql-lead-recycling-loop': ['marketing'],
  'rule-of-seven-growth-hacking': ['marketing'],
  'marketing-loop-vs-funnel': ['marketing'],
  'attribution-explained': ['marketing'],
  'budget-loop': ['marketing'],
  'viral-loop': ['marketing'],
  'plg-small-business': ['marketing'],
  'cohort-retention': ['marketing'],
  'reading-a-campaign': ['marketing'],

  // מכירות ולקוחות (חלקם גם איקומרס)
  'sales-chatbot-website': ['sales', 'ecommerce'],
  'reduce-cart-abandonment-agent': ['sales', 'ecommerce'],
  'ai-customer-service-ecommerce': ['sales', 'ecommerce'],
  'free-crm-small-business': ['sales'],
  'hubspot-alternative': ['sales'],
  'ai-crm-agent': ['sales'],
  'ai-sdr-lead-automation': ['sales'],
  'lead-enrichment-guide': ['sales'],
  'sdr-cost-human-vs-ai': ['sales'],

  // ניתוח נתונים ו-BI
  'ceo-kpi-dashboard': ['data'],
  'bi-dashboard-without-analyst': ['data'],
  'power-bi-alternative': ['data'],

  // תפעול ופרודוקטיביות
  'ai-meeting-summary': ['ops'],
  'hebrew-meeting-transcription': ['ops'],
  'meeting-productivity': ['ops'],
  'digital-signature-legal-israel': ['ops'],
  'smart-forms-business': ['ops'],
  'docusign-alternative': ['ops'],

  // GTM Engineering (4 שיווק + 4 מכירות)
  'gtm-marketing-what-is': ['marketing'],
  'consolidate-marketing-hubspot': ['marketing'],
  'lead-scoring-40-30-30': ['marketing'],
  'lifecycle-stages-mql-sql': ['marketing'],
  'gtm-sales-what-is': ['sales'],
  'speed-to-lead-sla': ['sales'],
  'outbound-engineering-clay': ['sales'],
  'pipeline-forecast-hygiene': ['sales'],

  // אסטרטגיה וצמיחה עסקית
  'startup-distribution-no-budget': ['strategy'],
  'product-market-fit-guide': ['strategy'],
  'partner-program-vs-white-label': ['strategy'],
  'beachhead-market': ['strategy'],
  'icp-target-audience': ['strategy'],
  'gtm-israel': ['strategy'],
  'first-month-free-does-it-work': ['strategy'],
  'transparent-pricing': ['strategy'],
  'dev-and-marketer-not-talking': ['strategy'],
  'project-spec-guide': ['strategy'],

  // לוויינים חדשים: CRM (מכירות ולקוחות)
  'crm-pricing-small-business-israel': ['sales'],
  'crm-whatsapp-integration-small-business': ['sales'],
  'crm-vs-erp-small-business': ['sales'],
  'is-crm-worth-it-small-business': ['sales'],
  'how-to-choose-crm-checklist': ['sales'],

  // לוויינים חדשים: פגישות (תפעול ופרודוקטיביות)
  'is-it-legal-to-record-a-meeting-in-israel': ['ops'],
  'ai-meeting-assistant-privacy-security-risks': ['ops'],
  'meeting-protocol-vs-summary-difference': ['ops'],
  'how-to-write-meeting-action-items-template': ['ops'],

  // לוויינים חדשים: חתימה דיגיטלית וטפסים (תפעול)
  'send-document-signature-whatsapp': ['ops'],
  'digital-signature-rental-contract-validity': ['ops'],
  'electronic-vs-digital-signature-difference': ['ops'],
  'freelancer-work-contract-template-digital-signature': ['ops'],

  // לוויינים חדשים: CRO ומשפך (איקומרס ושיווק)
  'one-page-vs-multi-step-checkout': ['ecommerce', 'marketing'],
  'guest-checkout-vs-forced-registration': ['ecommerce', 'marketing'],
  'whatsapp-cart-abandonment-reminder': ['ecommerce', 'marketing'],
  'exit-intent-popup-conversion-effectiveness': ['marketing', 'ecommerce'],
  'post-purchase-email-sequence-retention': ['marketing', 'ecommerce'],

  // לוויינים חדשים: BI ודשבורדים (ניתוח נתונים)
  'bi-dashboard-cost-small-business-israel': ['data'],
  'unify-scattered-business-data-into-one-dashboard': ['data'],
  'excel-google-sheets-vs-dedicated-dashboard': ['data'],
  'hire-data-analyst-vs-bi-software-cost': ['data'],
  'real-time-dashboard-why-it-matters-small-business': ['data'],

  // לוויינים חדשים: סושיאל ותוכן (שיווק)
  'social-media-content-management-cost-small-business': ['marketing'],
  'instagram-ai-content-label-2026-reach-impact': ['marketing', 'ai'],
  'social-media-posting-frequency-small-business': ['marketing'],
  'weekly-content-calendar-template-small-business': ['marketing'],
  'best-time-to-post-instagram-facebook-israel': ['marketing'],
};

/** Category slugs an article belongs to, primary first. Falls back to strategy. */
export function catSlugsOf(articleSlug: string): CategorySlug[] {
  return ARTICLE_CATS[articleSlug] ?? ['strategy'];
}

/** The primary (first) category slug for an article. */
export function primaryCatOf(articleSlug: string): CategorySlug {
  return catSlugsOf(articleSlug)[0];
}

/** The primary category label, for the card badge and spoke meta. */
export function primaryLabelOf(articleSlug: string): string {
  return labelOf(primaryCatOf(articleSlug));
}
