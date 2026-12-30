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
import AiAgentsConstellation from './AiAgentsConstellation';
import AiAgentsTimeline from './AiAgentsTimeline';

const AutomationHeroLottie = dynamic(() => import('../../components/AutomationHeroLottie'), { ssr: false });
const ScissorsLottie = dynamic(() => import('../../components/ScissorsLottie'), { ssr: false });

const wa = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent('שלום, ראיתי את helix.co.il ורציתי לשמוע על הטמעת אייג\'נטים בארגון')}`;

const agentsPkg = corePackages.find((p) => p.href === '/services/ai-agents') ?? corePackages[corePackages.length - 1];

const COMPARE = [
  {
    cls: 'chatbot',
    tag: 'צ\'אטבוט',
    rule: 'עונה',
    desc: 'מקבל שאלה, מחזיר תשובה. שיחה נחמדה, אבל הוא לא זז מעבר למילים. ברגע שצריך לבצע משהו בעולם האמיתי, הוא עוצר.',
  },
  {
    cls: 'automation',
    tag: 'אוטומציה',
    rule: 'מריצה כלל קבוע',
    desc: 'אם X אז Y. מצוינת למשימות קבועות, אבל שבירה: כל מקרה שלא חשבת עליו מראש מפיל אותה. היא לא מחליטה, רק מבצעת.',
  },
  {
    cls: 'agent',
    tag: 'אייג\'נט',
    rule: 'עושה את העבודה בעצמו',
    desc: 'מקבל מטרה, מתכנן, מבצע צעד אחר צעד, מחובר למערכות שלך, ומתקן את עצמו תוך כדי. כמו עובד, לא כמו כפתור.',
  },
];

export default function AiAgentsPageClient() {
  return (
    <div className="service-page">
      {/* ──── 1. HERO ──── */}
      <ServiceHero
        eyebrow="שירות · הטמעת אייג'נטים"
        title="צ'אטבוט עונה. אוטומציה מריצה כלל.<br/>אייג'נט עושה את העבודה בעצמו."
        subtitle="כולם מדברים על אייג'נטים, מעטים באמת הטמיעו אחד שעובד. אנחנו הילדים הטובים של עולם הדיגיטל, ואנחנו בונים לך סוכן AI שמבצע עבודה אמיתית: מחובר למערכות שלך, עם בקרה ואבטחה, מפיילוט ועד פרודקשן. בלי הייפ, עם ROI שאפשר לספור."
        price="החל מ-350 ₪"
        priceNote="לשעה · או לפי פרויקט · בלי חוזה"
        ctaHref={wa}
        ctaText="לשיחת אפיון חינם"
      >
        <AutomationHeroLottie />
      </ServiceHero>

      {/* ──── CLIENTS TRUST STRIP ──── */}
      <ClientsGrid />

      {/* ──── 2. NARRATIVE #1 + burning video ──── */}
      <section className="sp-narrative">
        <div className="container">
          <div className="sp-narrative-with-video">
            <ScrollTextHighlight className="sp-narrative-block" dimOpacity={0.12} blurAmount={1.5}>
              <h2>בוא נגיד את מה שכולם מרגישים ומעטים אומרים.</h2>
              <p>
                אתה והצוות שלך שורפים שעות על אותן משימות חוזרות: לענות לאותן שאלות, לרדוף אחרי לידים,
                להעתיק נתונים ממערכת למערכת, לעדכן את ה-CRM. עבודה שחייבים לעשות, אבל אף אחד לא נהנה ממנה.
              </p>
              <p>
                ניסית אולי צ'אטבוט, והוא ענה יפה אבל לא זז. ניסית אוטומציה, והיא נשברה בכל מקרה חריג.
                וכל הזמן הזה הדברים החשובים באמת מחכים, כי הזמן הולך על הקטנים.
              </p>
              <p className="sp-narrative-highlight">
                אייג'נט הוא לא עוד כלי, הוא עובד. הילדים הטובים בונים לך אחד שמבצע את העבודה הזו לבד, ומחזיר לך את הזמן.
              </p>
            </ScrollTextHighlight>
            <video className="sp-burn-video" src="/burning-money.mp4" autoPlay loop muted playsInline />
          </div>
        </div>
      </section>

      {/* ──── SIGNATURE: agent vs chatbot vs automation ──── */}
      <section className="sp2-section" id="what-is-agent">
        <div className="container">
          <ScrollReveal direction="up">
            <SectionHeader eyebrow="מה ההבדל" titleHtml="צ'אטבוט, אוטומציה, אייג'נט.<br>לא אותו דבר." />
            <p className="sp2-lead" style={{ maxWidth: 720, margin: '0 auto 2.5rem', textAlign: 'center' }}>
              המילה אייג'נט נזרקת על כל דבר, אז בוא נעשה סדר. ההבדל הוא לא בטכנולוגיה, הוא במה הכלי באמת מסוגל לעשות בשבילך.
            </p>
          </ScrollReveal>
          <ScrollReveal direction="up" stagger staggerDelay={0.1}>
            <div className="agentcmp-grid">
              {COMPARE.map((c) => (
                <div key={c.tag} className={`agentcmp-card ${c.cls === 'agent' ? 'is-agent' : ''}`}>
                  <span className="agentcmp-tag">{c.tag}</span>
                  <div className="agentcmp-rule">{c.rule}</div>
                  <p className="agentcmp-desc">{c.desc}</p>
                </div>
              ))}
            </div>
          </ScrollReveal>
          <ScrollReveal direction="up">
            <p className="sp2-lead" style={{ maxWidth: 720, margin: '2.5rem auto 0', textAlign: 'center' }}>
              <strong>השורה התחתונה:</strong> צ'אטבוט מדבר, אוטומציה מבצעת כלל, אייג'נט חושב ופועל. אנחנו בונים את השלישי. רוצה להעמיק? <a href="/articles/ai-agents-for-business-guide">המדריך המלא לסוכני AI לעסקים</a>.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 3. PAIN POINTS ──── */}
      <PainSection
        title="מכירים את הסיפור?"
        cards={[
          {
            title: 'הצוות טובע במשימות חוזרות',
            text: 'מענה לאותן שאלות, הזנת נתונים, מעקב לידים. עבודה שלא דורשת חשיבה אבל גוזלת את כל היום. הילדים הטובים נותנים את זה לאייג\'נט, ומשחררים את הצוות לדברים שבאמת חשובים.',
          },
          {
            title: 'ניסית צ\'אטבוט, והוא רק דיבר',
            text: 'הוא ענה יפה, אבל כשהגיע הרגע לבצע, לעדכן CRM, לקבוע פגישה, לשלוח הצעה, הוא עצר. הילדים הטובים בונים אייג\'נט שלא רק עונה, אלא עושה.',
          },
          {
            title: 'אוטומציה שנשברת בכל חריג',
            text: 'בנית תהליך אם-אז, והוא עבד עד שהגיע מקרה שלא חשבת עליו. אייג\'נט מתמודד עם מה שלא צפית, כי הוא מחליט ולא רק מבצע שרשרת קבועה.',
          },
        ]}
      />

      {/* ──── 4. honest ROI (instead of fake reviews) ──── */}
      <section className="sp-narrative">
        <div className="container">
          <ScrollReveal direction="up">
            <SectionHeader eyebrow="בלי הייפ" titleHtml="מה אייג'נט באמת מחזיר,<br>במספרים כנים." />
          </ScrollReveal>
          <ScrollReveal direction="up">
            <p className="sp2-lead" style={{ maxWidth: 780, margin: '0 auto', textAlign: 'center' }}>
              ספקים אוהבים להבטיח פי עשר. אנחנו מעדיפים את המספרים האמיתיים מהשטח. סוכן מעקב לידים מראה
              את ההחזר המהיר ביותר, בסביבות שלושה חודשים וחצי. טיקט שירות שנפתר על ידי AI עולה בערך תשיעית
              מטיקט אנושי, וסוכן טוב פותר 60 עד 70 אחוז מהפניות כבר במגע הראשון. מענה 24/7 משחזר בין 30 ל-60
              אחוז מהפניות שאבדו אחרי שעות העבודה. ואנחנו לא מוכרים לך משהו שאנחנו לא חיים: HELIX עצמה
              מריצה צי אייג'נטים שמנהל חלק מהעבודה שלנו, אז אנחנו מדברים מניסיון, לא מברושור.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 5. LEAD FORM, SOFT ──── */}
      <ScrollReveal direction="up">
        <LeadForm variant="soft" />
      </ScrollReveal>

      {/* ──── 6. CONSTELLATION ──── */}
      <AiAgentsConstellation />

      {/* ──── 7. TIMELINE ──── */}
      <AiAgentsTimeline />

      {/* ──── 8. SUB-SERVICES GRID (flip cards) ──── */}
      <section className="sp2-section">
        <div className="container">
          <ScrollReveal direction="up">
            <h2 className="sp2-section-title">מה כוללת ההטמעה</h2>
            <p className="sp2-lead">מחזור חיים מלא, ממיפוי ועד ליווי שוטף. בוחרים את מה שהעסק צריך.</p>
          </ScrollReveal>
          <ScrollReveal direction="up" stagger staggerDelay={0.08}>
            <div className="sp-services-grid">
              {[
                { icon: '🗺', title: 'מיפוי תהליכים', desc: 'מזהים איזו משימה חוזרת מתאימה לאייג\'נט ותחזיר הכי הרבה, ושם מתחילים. ROI קודם להייפ.' },
                { icon: '🛠', title: 'אפיון ובניית האייג\'נט', desc: 'בונים את הסוכן: המטרה, הכלים שלו, שכבת האורקסטרציה וההיגיון שמאחורי כל צעד.' },
                { icon: '🔌', title: 'חיבור למערכות', desc: 'מחברים ל-CRM, וואטסאפ, מייל, יומן ומסד הנתונים. כאן רוב העבודה, וזה מה שהופך סוכן לשימושי.' },
                { icon: '🛡', title: 'Guardrails ובקרה', desc: 'גבולות גזרה ברורים, אישור אנושי איפה שצריך, ואבטחת מידע לפי מודל הרמזור שלנו.' },
                { icon: '🧪', title: 'פיילוט מבוקר', desc: 'מריצים בסביבה מבוקרת עם דשבורד ניטור ובדיקות דיוק ומקרי קצה, לפני שמשחררים.' },
                { icon: '🚀', title: 'העלאה לפרודקשן', desc: 'מעלים לאוויר עם SLO, audit trail ובקרות. הסוכן מתחיל לעבוד באמת, לא בדמו.' },
                { icon: '🧠', title: 'מערכות רב-סוכניות', desc: 'כשמשימה מורכבת, בונים צוות סוכנים: אחד מתכנן, אחד מבצע, ומבקר שפוסל לפני שמשהו יוצא.' },
                { icon: '🔄', title: 'ליווי ואופטימיזציה', desc: 'ניטור שוטף, כיוונון, והדרכת הצוות לנהל את האייג\'נט. עובד צריך ניהול, לא רק השקה.' },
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

      {/* ──── 9. FEATURES (flip cards + stats) ──── */}
      <FeaturesSection
        title="מה נשאר לך ביד"
        lead="לא דמו מרשים שנעלם אחרי הפגישה. אייג\'נט שעובד בפרודקשן, מחובר למערכות שלך, ומחזיר זמן וכסף כל יום."
        gridClassName="sp-grid-3"
        stats={[
          { value: 340, suffix: '%', label: 'ROI ממוצע לסוכן מכירות בשנה הראשונה' },
          { value: 9, suffix: '×', label: 'זול יותר, טיקט שירות ב-AI מול אנושי' },
          { value: 5, suffix: ' חודשים', label: 'החזר השקעה חציוני' },
        ]}
        features={[
          { title: 'אייג\'נט מחובר למערכות', text: 'סוכן שעובד בתוך ה-CRM, הוואטסאפ והמייל שלך, לא בצד.' },
          { title: 'סוכן מכירות ומעקב לידים', text: 'עונה מיד, מסנן, מתעדף ומעביר ליד חם אליך תוך דקות.' },
          { title: 'סוכן שירות לקוחות 24/7', text: 'פותר את רוב הפניות לבד, ומעביר אליך רק את מה שבאמת צריך אדם.' },
          { title: 'בקרה ואבטחה מובנות', text: 'guardrails, אישור אנושי ואבטחת מידע לפי הרמזור. אתה בשליטה.' },
          { title: 'דשבורד ניטור', text: 'רואים בדיוק מה האייג\'נט עשה, כמה חסך, ואיפה צריך לכוונן.' },
          { title: 'ליווי שוטף', text: 'אנחנו נשארים לנטר, לשפר ולהדריך את הצוות שלך לנהל אותו.' },
        ]}
      />

      {/* ──── 10. NARRATIVE #2, "why this price" ──── */}
      <section className="sp-narrative">
        <div className="container">
          <ScrollTextHighlight className="sp-narrative-block" dimOpacity={0.12} blurAmount={1.5}>
            <h2>למה אנחנו, ולא קונסלטנסי יקר?</h2>
            <p>
              חברות ייעוץ גדולות גובות הון על הטמעת אייג'נטים, ולרוב מסתיימות במצגת. אנחנו הילדים הטובים,
              עובדים בהתאמה לעסק קטן ולארגון, במחיר שפוי, לפי שעה או לפי פרויקט.
            </p>
            <p>
              והכי חשוב, אנחנו לא מדברים על אייג'נטים מהצד. HELIX מריצה צי סוכנים משלה שמנהל חלק מהעבודה
              היומיומית שלנו. את מה שלמדנו על הגוף שלנו, אנחנו מביאים אליך.
            </p>
            <p className="sp-narrative-highlight">
              החל מ-350 ₪ לשעה, או מחיר קבוע לפרויקט. בלי חוזה, בלי דמי הקמה, בלי הבטחות באוויר.
            </p>
          </ScrollTextHighlight>
        </div>
      </section>

      {/* ──── 11. FOR WHO ──── */}
      <ForWhoSection
        yes={[
          'יש בעסק משימה חוזרת שגוזלת הרבה זמן או כסף',
          'אתה רוצה שמישהו יבצע, לא רק יענה',
          'כבר יש לך מערכות (CRM, וואטסאפ) שאפשר לחבר אליהן',
          'עסק קטן או ארגון שרוצה להקדים את המתחרים עם AI',
        ]}
        no={[
          'אתה מחפש קסם של לילה אחד, זו הטמעה ולא כפתור',
          'אין שום תהליך חוזר או מערכת לחבר אליה',
          'אתה רוצה שנבטיח פי עשר, אנחנו מדברים במספרים כנים',
        ]}
      />

      {/* ──── 12. PACKAGE CARD + scissors ──── */}
      <section className="sp2-section" id="packages">
        <div className="container">
          <ScrollReveal direction="up">
            <div className="sp-package-with-scissors">
              <div className="sp-scissors-wrap" aria-hidden="true">
                <ScissorsLottie />
              </div>
              <PackageCard pkg={agentsPkg} />
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 13. LEAD FORM, STRONG ──── */}
      <ScrollReveal direction="up">
        <LeadForm />
      </ScrollReveal>

      {/* ──── 14. TRUST BAR ──── */}
      <TrustBar items={[
        'בלי חוזה, לפי שעה או פרויקט',
        'ROI כנה, בלי הבטחות באוויר',
        'אבטחה ובקרה מובנות',
        'שיחת אפיון ראשונה חינם',
      ]} />

      {/* ──── 15. FAQ (with team image) ──── */}
      <section className="faq" id="faq">
        <div className="container">
          <SectionHeader
            eyebrow="שאלות נפוצות"
            titleHtml="שאלות שנשאלות<br>לפני שמתחילים."
          />
          <div className="faq-with-image">
            <ScrollTextHighlight className="faq-list" dimOpacity={0.2} blurAmount={1}>
              <FAQItem question="מה ההבדל בין אייג'נט לצ'אטבוט?">
                <p>צ'אטבוט עונה על שאלות. אייג'נט מקבל מטרה ומבצע אותה: מתכנן, פועל צעד אחר צעד, מחובר למערכות שלך, ומתקן את עצמו תוך כדי. צ'אטבוט מדבר, אייג'נט עושה.</p>
              </FAQItem>
              <FAQItem question="כמה זמן לוקח להטמיע אייג'נט?">
                <p>אייג'נט פשוט אפשר להעלות תוך שבועות ספורים. אייג'נט מורכב עם כמה אינטגרציות לוקח יותר. מתחילים תמיד בפיילוט מבוקר לפני פרודקשן, כדי לוודא שהוא עובד נכון.</p>
              </FAQItem>
              <FAQItem question="כמה זה עולה?">
                <p>החל מ-350 ₪ לשעה, או מחיר קבוע לפרויקט כשההיקף ברור. בשיחת אפיון קצרה נבין איזו משימה מתאימה ונגיד לך מספר, בלי הפתעות.</p>
              </FAQItem>
              <FAQItem question="איזו משימה הכי כדאי לתת לאייג'נט ראשון?">
                <p>מתחילים ממשימה חוזרת עם ROI גבוה וברור. סוכן מעקב לידים וסוכן שירות לקוחות מראים את ההחזר המהיר ביותר. במיפוי נבחר יחד את הנקודה הכי משתלמת להתחיל ממנה.</p>
              </FAQItem>
              <FAQItem question="זה בטוח? מה עם המידע שלי?">
                <p>אבטחה מובנית בכל הטמעה: guardrails, אישור אנושי איפה שצריך, ובקרת הרשאות כך שהאייג\'נט רואה רק מה שצריך. אנחנו גם בונים את זה לפי מודל הרמזור שלנו לאבטחת מידע ב-AI.</p>
              </FAQItem>
              <FAQItem question="מי מטמיע ומלווה?">
                <p>ערן ורון, אישית. HELIX מריצה צי אייג'נטים משלה, אז אנחנו מטמיעים אצלך את מה שכבר עובד אצלנו, לא תיאוריה.</p>
              </FAQItem>
            </ScrollTextHighlight>
            <div className="faq-image-side">
              <img src="/faq-team.png" alt="ערן ורון, הצוות של HELIX" className="faq-image" />
            </div>
          </div>
        </div>
      </section>

      {/* ──── 16. LEAD FORM, FINAL SOFT ──── */}
      <ScrollReveal direction="up">
        <LeadForm variant="soft" />
      </ScrollReveal>

      {/* ──── 17. FINAL CTA ──── */}
      <FinalCTA
        title="תן לאייג'נט לעשות את העבודה שאתה שונא."
        subtitle="הילדים הטובים מחכים לשיחה. שיחת אפיון ראשונה בחינם, נמצא יחד איזו משימה חוזרת מתאימה לאייג\'נט ראשון, ונגיד לך בכנות אם זה משתלם. בלי התחייבות."
        ctaHref={wa}
        ctaText="לשיחת אפיון בוואטסאפ"
      />
    </div>
  );
}
