'use client';

import ScrollReveal from '../ScrollReveal';
import SectionHeader from '../SectionHeader';

const PROGRAMS = [
  { name: 'צפון טק', by: 'מיזם של קרן רש״י ומפעל הפיס', desc: 'הכשרת עסקים ותושבי הצפון בשיווק ובבינה מלאכותית, אחרי המלחמה.' },
  { name: 'אופקים טק', by: 'מיזם הכשרה טכנולוגי', desc: 'ליווי והדרכה בכלי AI, שיווק דיגיטלי ומערכות עבודה חכמות.' },
];

const TOPICS = ['שיווק ובינה מלאכותית', 'מערכות Microsoft Copilot', 'הטמעת כלי AI בארגונים', 'הרצאות וסדנאות'];

const PRESS = [
  { label: '"פחדתי ממחשבים, היום יש לי ארבעה סוכני AI"', href: 'https://www.ynet.co.il/activism/article/syfsgmebxx' },
  { label: 'מה עוד אפשר לעשות עם AI בעבודה?', href: 'https://www.ynet.co.il/activism/article/hk50oe11gmx' },
];

const TESTIMONIALS = [
  { quote: 'השיעור הקודם היה מעולה וכבר השתמשתי בתובנות. העברתי כתבת יחסי ציבור לפי מה שלימדת, וזו הכי מוצלחת שכתבתי.', by: 'משתתפת בהכשרה' },
  { quote: 'אתה מעביר את החומר בצורה נדירה, ממש כיף. תודה לך.', by: 'משתתף בהרצאה' },
  { quote: 'בהחלט היה שיעור מעניין ביותר, וכבר בא לי להחתים את הכרטיסייה הראשונה.', by: 'חברת קהילה' },
];

/** Reusable leadership block: programs + topics + press + testimonials. */
export function LeadershipBody() {
  return (
    <>
      <ScrollReveal direction="up" stagger staggerDelay={0.1}>
        <div className="leadership-grid">
          {PROGRAMS.map((p) => (
            <div key={p.name} className="leadership-card">
              <h3 className="leadership-name">{p.name}</h3>
              <span className="leadership-by">{p.by}</span>
              <p className="leadership-desc">{p.desc}</p>
            </div>
          ))}
        </div>
      </ScrollReveal>

      <ScrollReveal direction="up">
        <div className="leadership-topics">
          <span className="leadership-topics-label">מה אנחנו מלמדים:</span>
          {TOPICS.map((t) => (
            <span key={t} className="leadership-chip">{t}</span>
          ))}
        </div>
      </ScrollReveal>

      {/* Press: covered by YNET */}
      <ScrollReveal direction="up">
        <div className="leadership-press">
          <span className="leadership-press-label">המיזם סוקר ב-YNET:</span>
          {PRESS.map((a) => (
            <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className="leadership-press-link">
              {a.label}
            </a>
          ))}
        </div>
      </ScrollReveal>

      {/* Testimonials from participants */}
      <ScrollReveal direction="up" stagger staggerDelay={0.1}>
        <div className="leadership-testimonials">
          {TESTIMONIALS.map((t) => (
            <figure key={t.quote} className="leadership-quote">
              <span className="leadership-quote-mark" aria-hidden="true">&ldquo;</span>
              <blockquote>{t.quote}</blockquote>
              <figcaption>{t.by}</figcaption>
            </figure>
          ))}
        </div>
      </ScrollReveal>
    </>
  );
}

export default function Leadership() {
  return (
    <section className="leadership-section" id="leadership">
      <div className="container">
        <ScrollReveal direction="up">
          <SectionHeader
            eyebrow="ההובלה שלנו בשטח"
            titleHtml="מובילים את צפון טק<br>ואת אופקים טק."
            description="לא רק מדברים AI, מלמדים אותו ברמה הלאומית. HELIX מובילה מיזמי הכשרה שמגיעים לעשרות עסקים וארגונים, בשיווק, בבינה מלאכותית, במערכות Microsoft Copilot ובהטמעת כלי AI."
          />
        </ScrollReveal>
        <LeadershipBody />
      </div>
    </section>
  );
}
