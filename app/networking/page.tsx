import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { CommunitiesGrid } from '../components/sections/Communities';
import SectionHeader from '../components/SectionHeader';
import ScrollReveal from '../components/ScrollReveal';
import JsonLd from '@/app/components/JsonLd';
import { breadcrumbSchema } from '@/lib/schema';

export const metadata: Metadata = {
  title: 'הקהילות של HELIX · נטוורקינג לעסקים קטנים ולעוסקים ב-AI',
  description:
    'הצטרפו לקהילות של HELIX: הבית לעסקים קטנים, קהילת הפרגונים, וקהילת האייג׳נטים של ישראל. וואטסאפ, פייסבוק, יוטיוב וניוזלטר. נטוורקינג, ערך וחיבורים, חינם.',
};

// Temporary personal-area destination until the community domain is confirmed.
const PERSONAL_AREA = SITE.crmSignupUrl;

export default function NetworkingPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'בית', url: SITE.url },
            { name: 'קהילות ונטוורקינג', url: `${SITE.url}/networking` },
          ]),
        ]}
      />
      <main id="main-content" className="communities-section" style={{ paddingTop: 'clamp(100px, 16vw, 160px)' }}>
        <div className="container">
          <ScrollReveal direction="up">
            <SectionHeader
              eyebrow="נטוורקינג · הקהילות שלנו"
              titleHtml="לא בונים עסק לבד.<br>בונים אותו בתוך קהילה."
              description="בנינו כמה בתים חמים לעצמאים, לעסקים קטנים ולעוסקים בעולם ה-AI. מקום לשאול, לפרגן, להתחבר ולהתעדכן. בחרו איפה נוח לכם, והצטרפו חינם."
            />
          </ScrollReveal>

          <ScrollReveal direction="up" stagger staggerDelay={0.1}>
            <CommunitiesGrid />
          </ScrollReveal>

          <ScrollReveal direction="up">
            <div className="networking-personal">
              <p className="sp2-lead" style={{ marginBottom: 20 }}>
                כבר חברים? האיזור האישי שלכם מרכז את כל הקהילות, התכנים והכלים במקום אחד.
              </p>
              <a href={PERSONAL_AREA} target="_blank" rel="noopener noreferrer" className="networking-personal-btn">
                לאיזור האישי שלי ←
              </a>
            </div>
          </ScrollReveal>
        </div>
      </main>
    </>
  );
}
