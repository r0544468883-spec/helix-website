'use client';

import dynamic from 'next/dynamic';
import { SITE } from '@/lib/site';
import { EmojiIcon } from '@/lib/emoji-icon';
import ServiceHero from '../../components/service/ServiceHero';
import PainSection from '../../components/service/PainSection';
import FeaturesSection from '../../components/service/FeaturesSection';
import ForWhoSection from '../../components/service/ForWhoSection';
import TrustBar from '../../components/service/TrustBar';
import FinalCTA from '../../components/service/FinalCTA';
import LeadForm from '../../components/sections/LeadForm';
import { PackageCard, corePackages } from '../../components/sections/Services';
import ScrollReveal from '../../components/ScrollReveal';
import ScrollTextHighlight from '../../components/ScrollTextHighlight';
import FAQItem from '../../components/FAQItem';
import SectionHeader from '../../components/SectionHeader';
import ClientsGrid from '../../components/ClientsGrid';
import AiAdoptionConstellation from './AiAdoptionConstellation';
import AiAdoptionTimeline from './AiAdoptionTimeline';

const PeopleLottie = dynamic(() => import('../../components/PeopleLottie'), { ssr: false });
const ScissorsLottie = dynamic(() => import('../../components/ScissorsLottie'), { ssr: false });

const wa = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent('שלום, ראיתי את helix.co.il ורציתי לשמוע על אימוץ והטמעת AI בארגון')}`;

const adoptionPkg = corePackages.find((p) => p.href === '/services/ai-adoption') ?? corePackages[corePackages.length - 1];

export default function AiAdoptionPageClient() {
  return (
    <div className="service-page">
      {/* ──── 1. HERO ──── */}
      <ServiceHero
        eyebrow="שירות · אימוץ והטמעת AI"
        title="הצוות שלך באמת משתמש ב-AI כל יום,<br/>לא רק שומע עליו."
        subtitle="לכולם יש ChatGPT פתוח בטאב, וכולם עדיין עובדים אותו דבר. אנחנו הילדים הטובים של עולם הדיגיטל, ואנחנו גורמים ל-AI באמת להיכנס לעבודה: הרצאות וסדנאות, פלייבוקים, הטמעת Microsoft Copilot, ובניית הרגלים שנשארים. אנחנו מובילים את צפון טק ואופקים טק, אז את זה אנחנו עושים בגדול."
        price="החל מ-250 ₪"
        priceNote="להרצאה או סדנה · ליווי הטמעה לפי פרויקט"
        ctaHref={wa}
        ctaText="לשיחת אפיון חינם"
      >
        <PeopleLottie />
      </ServiceHero>

      {/* ──── CLIENTS TRUST STRIP ──── */}
      <ClientsGrid />

      {/* ──── 2. NARRATIVE #1 + burning video ──── */}
      <section className="sp-narrative">
        <div className="container">
          <div className="sp-narrative-with-video">
            <ScrollTextHighlight className="sp-narrative-block" dimOpacity={0.12} blurAmount={1.5}>
              <h2>בוא נגיד את מה שקורה באמת בעסקים.</h2>
              <p>
                קנית מנוי ל-ChatGPT, אולי שלחת את הצוות להרצאה, וכולם יצאו נלהבים. ואז, שבוע אחרי,
                כולם חזרו לעבוד בדיוק כמו קודם. הידע היה שם, השימוש לא.
              </p>
              <p>
                זו הבעיה האמיתית של AI בארגון. לא חוסר כלים, יש שפע. חוסר אימוץ. בלי שינוי הרגלים
                אמיתי, הכלי הכי חזק בעולם נשאר טאב פתוח שאף אחד לא נוגע בו.
              </p>
              <p className="sp-narrative-highlight">
                הילדים הטובים לא מלמדים AI, הם מטמיעים אותו. עד שהצוות שלך עובד אחרת, לא רק יודע אחרת.
              </p>
            </ScrollTextHighlight>
            <video className="sp-burn-video" src="/burning-money.mp4" autoPlay loop muted playsInline />
          </div>
        </div>
      </section>

      {/* ──── SIGNATURE: leadership proof (צפון טק / אופקים טק) ──── */}
      <section className="sp2-section" id="leadership">
        <div className="container">
          <ScrollReveal direction="up">
            <SectionHeader eyebrow="למה דווקא אנחנו" titleHtml="מובילים את צפון טק<br>ואת אופקים טק." />
            <p className="sp2-lead" style={{ maxWidth: 740, margin: '0 auto 2.5rem', textAlign: 'center' }}>
              אנחנו לא מלמדים AI מהצד. HELIX מובילה מיזמי הכשרה לאומיים שמגיעים לעשרות עסקים וארגונים.
              את מה שאנחנו עושים שם בגדול, אנחנו מביאים אליך.
            </p>
          </ScrollReveal>
          <ScrollReveal direction="up" stagger staggerDelay={0.1}>
            <div className="leadership-grid">
              <div className="leadership-card">
                <h3 className="leadership-name">צפון טק</h3>
                <span className="leadership-by">מיזם של קרן רש״י ומפעל הפיס</span>
                <p className="leadership-desc">הכשרת עסקים וארגונים בצפון בשיווק ובבינה מלאכותית.</p>
              </div>
              <div className="leadership-card">
                <h3 className="leadership-name">אופקים טק</h3>
                <span className="leadership-by">מיזם הכשרה טכנולוגי</span>
                <p className="leadership-desc">ליווי והדרכה בכלי AI, שיווק דיגיטלי ומערכות עבודה חכמות.</p>
              </div>
            </div>
          </ScrollReveal>
          <ScrollReveal direction="up">
            <div className="leadership-topics">
              <span className="leadership-topics-label">מה אנחנו מלמדים:</span>
              {['שיווק ובינה מלאכותית', 'מערכות Microsoft Copilot', 'הטמעת כלי AI בארגונים'].map((t) => (
                <span key={t} className="leadership-chip">{t}</span>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 3. PAIN POINTS ──── */}
      <PainSection
        title="מכירים את הסיפור?"
        cards={[
          {
            title: 'כולם נלהבים, אף אחד לא משנה הרגל',
            text: 'ההרצאה הייתה מעולה, הצוות יצא מרוצה, ושבוע אחרי כולם חזרו לעבוד כמו קודם. הילדים הטובים לא עוצרים בהרצאה, הם מלווים עד שזה נכנס לעבודה.',
          },
          {
            title: 'קנית כלים, אף אחד לא משתמש',
            text: 'יש מנויים ל-AI שיושבים ולא נוגעים בהם. בלי הדרכה ובלי פלייבוקים, אנשים לא יודעים מאיפה להתחיל. הילדים הטובים נותנים לצוות ידיים על המקלדת מהיום הראשון.',
          },
          {
            title: 'כל אחד עושה משהו אחר',
            text: 'אחד משתמש, אחד לא, ואין שפה משותפת או נוהל. הילדים הטובים בונים champions, פלייבוקים ונהלים, כך שכל הארגון עובד באותה שיטה.',
          },
        ]}
      />

      {/* ──── 4. LEAD FORM, SOFT ──── */}
      <ScrollReveal direction="up">
        <LeadForm variant="soft" />
      </ScrollReveal>

      {/* ──── 5. CONSTELLATION ──── */}
      <AiAdoptionConstellation />

      {/* ──── 6. TIMELINE ──── */}
      <AiAdoptionTimeline />

      {/* ──── 7. SUB-SERVICES GRID (flip cards) ──── */}
      <section className="sp2-section">
        <div className="container">
          <ScrollReveal direction="up">
            <h2 className="sp2-section-title">מה כוללת ההכשרה</h2>
            <p className="sp2-lead">מהרצאה בודדת ועד ליווי הטמעה מלא. בוחרים לפי מה שהארגון צריך.</p>
          </ScrollReveal>
          <ScrollReveal direction="up" stagger staggerDelay={0.08}>
            <div className="sp-services-grid">
              {[
                { icon: '🎤', title: 'הרצאות AI', desc: 'הרצאה שמדליקה את הצוות ונותנת תמונה ברורה מה אפשר לעשות עם AI כבר מחר בבוקר.' },
                { icon: '🧑‍🏫', title: 'סדנאות מעשיות', desc: 'ידיים על המקלדת. כל משתתף יוצא עם פרומפטים וכלים אמיתיים לעבודה שלו, לא תיאוריה.' },
                { icon: '🗺', title: 'מיפוי הזדמנויות', desc: 'מזהים איפה AI יחסוך לכם הכי הרבה, ומתחילים משם. ROI קודם להתלהבות.' },
                { icon: '📒', title: 'פלייבוקים ופרומפטים', desc: 'ספריית פרומפטים ומתכונים מוכנים לתפקידים שלכם, כך שאף אחד לא מתחיל מדף ריק.' },
                { icon: '🟦', title: 'הטמעת Microsoft Copilot', desc: 'הטמעה נכונה של Copilot וכלי AI אחרים לתוך העבודה היומיומית בארגון.' },
                { icon: '🙋', title: 'בניית Champions', desc: 'מכשירים מובילים פנימיים שימשיכו להניע את השימוש גם אחרי שנסיים.' },
                { icon: '📋', title: 'נהלי עבודה', desc: 'שפה משותפת ונהלים ברורים לשימוש ב-AI, כך שכל הארגון עובד באותה שיטה (ובבטחה).' },
                { icon: '📊', title: 'מדידת אימוץ', desc: 'בודקים כמה הצוות באמת משתמש, ומכווננים, כי אימוץ נמדד בשימוש, לא בהתלהבות.' },
              ].map((svc) => (
                <div key={svc.title} className="flip-card">
                  <div className="flip-card-inner">
                    <div className="flip-card-front">
                      <span className="flip-card-icon"><EmojiIcon e={svc.icon} /></span>
                      <h3>{svc.title}</h3>
                    </div>
                    <div className="flip-card-back">
                      <span className="flip-card-icon"><EmojiIcon e={svc.icon} /></span>
                      <h3>{svc.title}</h3>
                      <p>{svc.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 8. FEATURES (flip cards + stats) ──── */}
      <FeaturesSection
        title="מה נשאר לך ביד"
        lead="לא התלהבות שמתפוגגת. צוות שמשתמש, פלייבוקים שנשארים, ונהלים שאפשר להצביע עליהם."
        gridClassName="sp-grid-3"
        stats={[
          { value: 2, suffix: ' מיזמים', label: 'צפון טק ואופקים טק שאנחנו מובילים' },
          { value: 4, suffix: ' מנועים', label: 'ChatGPT · Claude · Copilot · Gemini' },
          { value: 1, suffix: ' סדנה', label: 'והצוות כבר מתחיל לעבוד אחרת' },
        ]}
        features={[
          { title: 'צוות שיודע להשתמש', text: 'כל עובד יוצא עם כלים ופרומפטים לעבודה היומיומית שלו, לא רק עם השראה.' },
          { title: 'ספריית פלייבוקים', text: 'מתכונים מוכנים לתפקידים שונים, כך שאף אחד לא מתחיל מדף ריק.' },
          { title: 'Copilot מוטמע', text: 'Microsoft Copilot וכלי AI אחרים נכנסים לתוך העבודה, לא נשארים בצד.' },
          { title: 'Champions פנימיים', text: 'מובילים בארגון שימשיכו להניע את השימוש גם אחרי שנסיים.' },
          { title: 'נהלי AI ברורים', text: 'שפה משותפת ונוהל שימוש, כולל שימוש בטוח במידע.' },
          { title: 'מדידת אימוץ', text: 'תמונה ברורה כמה באמת משתמשים, ואיפה צריך לכוונן.' },
        ]}
      />

      {/* ──── 9. NARRATIVE #2 ──── */}
      <section className="sp-narrative">
        <div className="container">
          <ScrollTextHighlight className="sp-narrative-block" dimOpacity={0.12} blurAmount={1.5}>
            <h2>למה אצלנו זה באמת נכנס לעבודה?</h2>
            <p>
              כי אנחנו לא עוצרים בהרצאה. רוב הגופים מוכרים לך יום הדרכה ונעלמים. הילדים הטובים נשארים
              עד שרואים שינוי: פלייבוקים, champions, נהלים ומדידה. אימוץ זה תהליך, לא אירוע.
            </p>
            <p>
              ואת זה אנחנו עושים בגדול. כשמובילים מיזמי הכשרה כמו צפון טק ואופקים טק, לומדים בדיוק מה
              גורם לאנשים אמיתיים, בעסקים אמיתיים, להתחיל להשתמש. את הניסיון הזה אנחנו מביאים אליך.
            </p>
            <p className="sp-narrative-highlight">
              החל מ-250 ₪ לשעה להרצאה או סדנה, וליווי הטמעה מלא לפי פרויקט. בלי חוזה.
            </p>
          </ScrollTextHighlight>
        </div>
      </section>

      {/* ──── 10. FOR WHO ──── */}
      <ForWhoSection
        yes={[
          'יש לך צוות שאתה רוצה שבאמת ישתמש ב-AI',
          'קניתם כלים או מנויים, ואף אחד לא נוגע בהם',
          'אתה רוצה הרצאה שמדליקה, או הטמעה מלאה, או שניהם',
          'עסק, ארגון או צוות שרוצה שפה ונהלים משותפים',
        ]}
        no={[
          'אתה מחפש רק הרצאה חד פעמית בלי שום המשך (אפשר, אבל חבל)',
          'אתה מצפה שהצוות ישתנה בלי לתרגל ולהתמיד',
          'אין בארגון שום עבודה שאפשר לשפר עם AI',
        ]}
      />

      {/* ──── 11. PACKAGE CARD + scissors ──── */}
      <section className="sp2-section" id="packages">
        <div className="container">
          <ScrollReveal direction="up">
            <div className="sp-package-with-scissors">
              <div className="sp-scissors-wrap" aria-hidden="true">
                <ScissorsLottie />
              </div>
              <PackageCard pkg={adoptionPkg} />
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 12. LEAD FORM, STRONG ──── */}
      <ScrollReveal direction="up">
        <LeadForm />
      </ScrollReveal>

      {/* ──── 13. TRUST BAR ──── */}
      <TrustBar items={[
        'מובילים צפון טק ואופקים טק',
        'מהרצאה ועד הטמעה מלאה',
        'בלי חוזה, לפי שעה או פרויקט',
        'שיחת אפיון ראשונה חינם',
      ]} />

      {/* ──── 14. FAQ (with team image) ──── */}
      <section className="faq" id="faq">
        <div className="container">
          <SectionHeader
            eyebrow="שאלות נפוצות"
            titleHtml="שאלות שנשאלות<br>לפני שמתחילים."
          />
          <div className="faq-with-image">
            <ScrollTextHighlight className="faq-list" dimOpacity={0.2} blurAmount={1}>
              <FAQItem question="מה ההבדל בין הרצאה לסדנה לליווי הטמעה?">
                <p>הרצאה מדליקה ונותנת תמונה. סדנה היא ידיים על המקלדת, כל משתתף יוצא עם כלים. ליווי הטמעה הוא התהליך המלא: פלייבוקים, champions, נהלים ומדידה, עד שהצוות באמת עובד אחרת.</p>
              </FAQItem>
              <FAQItem question="כמה זה עולה?">
                <p>הרצאות וסדנאות החל מ-250 ₪ לשעה. ליווי הטמעה מלא מתומחר לפי פרויקט, לפי היקף הצוות והמטרות. בשיחת אפיון קצרה נבין מה מתאים ונגיד לך מספר.</p>
              </FAQItem>
              <FAQItem question="אתם מלמדים גם Microsoft Copilot?">
                <p>כן. Copilot הוא חלק מרכזי מההטמעה בארגונים, לצד ChatGPT, Claude ו-Gemini. אנחנו מלמדים את הכלי שמתאים לעבודה שלכם ולמערכות שכבר יש לכם.</p>
              </FAQItem>
              <FAQItem question="איך אתם גורמים לזה באמת להיכנס לעבודה?">
                <p>לא עוצרים בהרצאה. בונים פלייבוקים לתפקידים, מכשירים champions פנימיים, כותבים נהלים, ומודדים שימוש בפועל. אימוץ זה שינוי הרגלים, ואנחנו מלווים אותו.</p>
              </FAQItem>
              <FAQItem question="זה מתאים לעסק קטן או לארגון גדול?">
                <p>לשניהם. עסק קטן מקבל הרצאה או סדנה ממוקדת. ארגון מקבל תהליך אימוץ מלא עם champions, נהלים ומדידה לכל צוות.</p>
              </FAQItem>
              <FAQItem question="מי מעביר?">
                <p>ערן ורון, אישית. אנחנו מובילים את מיזמי צפון טק ואופקים טק, אז זה מה שאנחנו עושים כל שבוע מול עסקים אמיתיים, לא תיאוריה.</p>
              </FAQItem>
            </ScrollTextHighlight>
            <div className="faq-image-side">
              <img src="/faq-team.png" alt="ערן ורון, הצוות של HELIX" className="faq-image" />
            </div>
          </div>
        </div>
      </section>

      {/* ──── 15. LEAD FORM, FINAL SOFT ──── */}
      <ScrollReveal direction="up">
        <LeadForm variant="soft" />
      </ScrollReveal>

      {/* ──── 16. FINAL CTA ──── */}
      <FinalCTA
        title="שה-AI באמת ייכנס לעבודה, לא יישאר טאב פתוח."
        subtitle="הילדים הטובים מחכים לשיחה. שיחת אפיון ראשונה בחינם, נבין מה הצוות שלך צריך, ונגיד לך אם הרצאה, סדנה או הטמעה מלאה מתאימות לך. בלי התחייבות."
        ctaHref={wa}
        ctaText="לשיחת אפיון בוואטסאפ"
      />
    </div>
  );
}
