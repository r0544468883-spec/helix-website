import type { Metadata } from 'next';
import AiSecurityPageClient from './AiSecurityPageClient';
import JsonLd from '@/app/components/JsonLd';
import { SITE } from '@/lib/site';
import { serviceSchema, breadcrumbSchema } from '@/lib/schema';

export const metadata: Metadata = {
  title: 'אבטחת מידע במנועי AI · תוכנית מלאה + ציות תיקון 13 | HELIX',
  description:
    'תוכנית אבטחת מידע ל-AI לעסקים ולארגונים: אודיט Shadow AI, הערכת סיכונים, מדיניות AI כתובה, מיפוי ציות לתיקון 13 לחוק הגנת הפרטיות, הדרכת עובדים עם מודל הרמזור, המלצות בקרה וליווי שוטף. מעשי, בעברית פשוטה, במחיר שפוי לעסק קטן ולארגון. החל מ-450 ₪ לשעה או לפי פרויקט.',
};

export default function AiSecurityPage() {
  return (
    <>
      <JsonLd
        data={[
          serviceSchema({
            name: 'אבטחת מידע במנועי AI',
            description:
              'תוכנית אבטחת מידע לשימוש בכלי בינה מלאכותית בעסקים ובארגונים: אודיט Shadow AI, הערכת סיכונים, מדיניות AI (Acceptable Use), מיפוי ציות לתיקון 13 לחוק הגנת הפרטיות, הדרכת עובדים עם מודל הרמזור, המלצות בקרה (הרשאות, התממה, DLP), בדיקת ספקים וליווי רבעוני.',
            path: '/services/ai-security',
            serviceType: 'AI Information Security',
          }),
          breadcrumbSchema([
            { name: 'בית', url: SITE.url },
            { name: 'אבטחת מידע ב-AI', url: `${SITE.url}/services/ai-security` },
          ]),
        ]}
      />
      <AiSecurityPageClient />
    </>
  );
}
