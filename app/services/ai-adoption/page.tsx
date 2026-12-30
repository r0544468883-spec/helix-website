import type { Metadata } from 'next';
import AiAdoptionPageClient from './AiAdoptionPageClient';
import JsonLd from '@/app/components/JsonLd';
import { SITE } from '@/lib/site';
import { serviceSchema, breadcrumbSchema } from '@/lib/schema';

export const metadata: Metadata = {
  title: 'אימוץ והטמעת AI בארגון · הרצאות, סדנאות והכשרת צוות | HELIX',
  description:
    'שהצוות שלך באמת ישתמש ב-AI כל יום, לא רק ישמע עליו. הרצאות וסדנאות, מיפוי הזדמנויות, פלייבוקים, הטמעת Microsoft Copilot וכלי AI, בניית צchampions ונהלים. מובילים את צפון טק ואופקים טק. החל מ-250 ₪ לשעה.',
};

export default function AiAdoptionPage() {
  return (
    <>
      <JsonLd
        data={[
          serviceSchema({
            name: 'אימוץ והטמעת AI בארגון',
            description:
              'הכשרה ואימוץ בינה מלאכותית בארגון: הרצאות וסדנאות, מיפוי הזדמנויות, פלייבוקים ופרומפטים, הטמעת Microsoft Copilot וכלי AI, בניית champions פנימיים, נהלי עבודה ומדידת אימוץ. HELIX מובילה את מיזמי צפון טק (קרן רש״י ומפעל הפיס) ואופקים טק.',
            path: '/services/ai-adoption',
            serviceType: 'AI Adoption and Enablement',
          }),
          breadcrumbSchema([
            { name: 'בית', url: SITE.url },
            { name: 'אימוץ והטמעת AI', url: `${SITE.url}/services/ai-adoption` },
          ]),
        ]}
      />
      <AiAdoptionPageClient />
    </>
  );
}
