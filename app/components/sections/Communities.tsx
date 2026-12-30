'use client';

import ScrollReveal from '../ScrollReveal';
import SectionHeader from '../SectionHeader';

type Link = { label: string; href: string; color: string };
type Community = { name: string; desc: string; links: Link[] };

const WA = '#25D366';
const FB = '#1877F2';
const YT = '#FF0000';
const LI = '#0A66C2';

export const COMMUNITIES: Community[] = [
  {
    name: 'הבית לעסקים קטנים',
    desc: 'הבית החם של העצמאים והעסקים הקטנים. שאלות, תשובות וערך יומיומי, בלי מכירות ובלי ספאם.',
    links: [
      { label: 'וואטסאפ', href: 'https://chat.whatsapp.com/Jbev0QC1trM0VddegO3oqa', color: WA },
      { label: 'פייסבוק', href: 'https://www.facebook.com/groups/habayitlaasakim', color: FB },
      { label: 'יוטיוב', href: 'https://www.youtube.com/@HABAYIT-LE-ASAKIM-KTANIM', color: YT },
    ],
  },
  {
    name: 'קהילת הפרגונים',
    desc: 'מרחב של פרגון, חיבורים והפניות הדדיות בין בעלי עסקים. כאן נותנים קודם.',
    links: [
      { label: 'וואטסאפ', href: 'https://chat.whatsapp.com/KTot0YVP3Mo9eOJWXQt0nB', color: WA },
    ],
  },
  {
    name: 'קהילת האייג׳נטים של ישראל',
    desc: 'הקהילה המובילה בישראל לכל מי שעוסק בסוכני AI. קבוצת פייסבוק לדיון, וניוזלטר שבועי לעומק.',
    links: [
      { label: 'פייסבוק', href: 'https://www.facebook.com/groups/2696059894148023', color: FB },
      { label: 'ניוזלטר לינקדאין', href: 'https://www.linkedin.com/newsletters/7542289258682818560/', color: LI },
    ],
  },
];

/** The communities grid, reused on the homepage section and the /networking page. */
export function CommunitiesGrid() {
  return (
    <div className="communities-grid">
      {COMMUNITIES.map((c) => (
        <div key={c.name} className="community-card">
          <h3 className="community-name">{c.name}</h3>
          <p className="community-desc">{c.desc}</p>
          <div className="community-links">
            {c.links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="community-btn"
                style={{ ['--pc' as string]: l.color }}
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Communities() {
  return (
    <section className="communities-section" id="communities">
      <div className="container">
        <ScrollReveal direction="up">
          <SectionHeader
            eyebrow="הקהילות שלנו"
            titleHtml="לא עובדים לבד.<br>מצטרפים לקהילה."
            description="בנינו כמה בתים חמים לעצמאים, לעסקים קטנים ולעוסקים ב-AI. בוחרים איפה נוח לכם, ומצטרפים חינם."
          />
        </ScrollReveal>
        <ScrollReveal direction="up" stagger staggerDelay={0.1}>
          <CommunitiesGrid />
        </ScrollReveal>
      </div>
    </section>
  );
}
