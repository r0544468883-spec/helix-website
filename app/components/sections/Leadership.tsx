'use client';

import ScrollReveal from '../ScrollReveal';
import SectionHeader from '../SectionHeader';

const PROGRAMS = [
  { name: 'צפון טק', by: 'מיזם של קרן רש״י ומפעל הפיס', desc: 'הכשרת עסקים וארגונים בצפון בשיווק ובבינה מלאכותית.' },
  { name: 'אופקים טק', by: 'מיזם הכשרה טכנולוגי', desc: 'ליווי והדרכה בכלי AI, שיווק דיגיטלי ומערכות עבודה חכמות.' },
];

const TOPICS = ['שיווק ובינה מלאכותית', 'מערכות Microsoft Copilot', 'הטמעת כלי AI בארגונים', 'הרצאות וסדנאות'];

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
      </div>
    </section>
  );
}
