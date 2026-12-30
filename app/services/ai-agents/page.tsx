import type { Metadata } from 'next';
import AiAgentsPageClient from './AiAgentsPageClient';
import JsonLd from '@/app/components/JsonLd';
import { SITE } from '@/lib/site';
import { serviceSchema, breadcrumbSchema } from '@/lib/schema';

export const metadata: Metadata = {
  title: 'הטמעת אייג\'נטים בארגונים · סוכני AI שעושים את העבודה | HELIX',
  description:
    'לא עוד צ\'אטבוט שעונה. אנחנו בונים ומטמיעים סוכני AI שמבצעים עבודה אמיתית: מחוברים למערכות שלך, עם בקרה ואבטחה, מפיילוט ועד פרודקשן. סוכן מכירות, שירות, בק-אופיס ועוד. החל מ-350 ₪ לשעה או לפי פרויקט.',
};

export default function AiAgentsPage() {
  return (
    <>
      <JsonLd
        data={[
          serviceSchema({
            name: 'הטמעת אייג\'נטים בארגונים',
            description:
              'בנייה והטמעה של סוכני AI אוטונומיים שמבצעים עבודה בפרודקשן: מיפוי תהליכים, אפיון ובניית האייג\'נט, חיבור למערכות (CRM, ERP, וואטסאפ, API), guardrails ו-human-in-the-loop, פיילוט מבוקר, העלאה לפרודקשן, מערכות רב-סוכניות וליווי שוטף.',
            path: '/services/ai-agents',
            serviceType: 'AI Agent Implementation',
          }),
          breadcrumbSchema([
            { name: 'בית', url: SITE.url },
            { name: 'הטמעת אייג\'נטים', url: `${SITE.url}/services/ai-agents` },
          ]),
        ]}
      />
      <AiAgentsPageClient />
    </>
  );
}
