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
import AiSecurityConstellation from './AiSecurityConstellation';
import AiSecurityTimeline from './AiSecurityTimeline';

const AIServiceLottie = dynamic(() => import('../../components/AIServiceLottie'), { ssr: false });
const ScissorsLottie = dynamic(() => import('../../components/ScissorsLottie'), { ssr: false });

const wa = `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent('שלום, ראיתי את helix.co.il ורציתי לשמוע על שירות אבטחת מידע במנועי AI')}`;

const secPkg = corePackages.find((p) => p.href === '/services/ai-security') ?? corePackages[corePackages.length - 1];

const RAMZOR = [
  {
    cls: 'green',
    tag: 'ירוק · ציבורי',
    rule: 'זורם חופשי, גם לכלי חיצוני',
    items: [
      'מה שכבר פורסם באתר ובעמודים שלך',
      'מחירונים, נהלים ותנאים פומביים',
      'הודעות ותכנים ששלחת ללקוחות',
      'כל מה שגלוי ממילא לכל אחד',
    ],
    note: 'אם זה כבר גלוי לכולם, אין סיכון להעלות אותו לכלי. גם עם חיפוש ברשת.',
  },
  {
    cls: 'yellow',
    tag: 'צהוב · פנימי',
    rule: 'רק בכלי הארגוני המוגן',
    items: [
      'נהלים פנימיים וטיוטות',
      'תקציב או יעדים לפני אישור',
      'מיילים והתכתבויות בין עובדים',
      'תמלול ישיבה פנימית',
    ],
    note: 'צהוב זה "כן, אבל רק בבית". אותו מסמך בכלי חיצוני הופך לדליפה.',
  },
  {
    cls: 'red',
    tag: 'אדום · רגיש',
    rule: 'אסור כמו שהוא, רק אחרי התממה',
    items: [
      'פרטי לקוחות ועובדים',
      'בריאות, שכר, גבייה, תלונות',
      'נתונים אישיים מזהים',
      'כל מידע שחושף אדם ספציפי',
    ],
    note: 'אדום הוא לא "אסור להשתמש". הוא "אסור כמו שהוא". מורידים את ה"מי", משאירים את ה"מה", ואפשר.',
  },
];

export default function AiSecurityPageClient() {
  return (
    <div className="service-page">
      {/* ──── 1. HERO ──── */}
      <ServiceHero
        eyebrow="שירות · אבטחת מידע ב-AI"
        title="ברגע זה, מישהו בעסק שלך הדביק פרטי לקוח ל-ChatGPT.<br/>בלי לחשוב פעמיים."
        subtitle="הבינה המלאכותית נכנסה לעסק מהדלת האחורית, והעובדים כבר משתמשים בה. אנחנו הילדים הטובים של עולם הדיגיטל, ובונים לך תוכנית אבטחת מידע שלמה ל-AI: אודיט מה דולף, מדיניות כתובה, יישור קו עם תיקון 13 לחוק הגנת הפרטיות, והדרכת עובדים עם מודל רמזור שכולם זוכרים. בלי ז׳רגון משפטי, בלי לעצור את העבודה."
        price="החל מ-450 ₪"
        priceNote="לשעה · או לפי פרויקט · בלי חוזה"
        ctaHref={wa}
        ctaText="לשיחת אבחון חינם"
      >
        <AIServiceLottie />
      </ServiceHero>

      {/* ──── CLIENTS TRUST STRIP ──── */}
      <ClientsGrid />

      {/* ──── 2. NARRATIVE #1 + burning video ──── */}
      <section className="sp-narrative">
        <div className="container">
          <div className="sp-narrative-with-video">
            <ScrollTextHighlight className="sp-narrative-block" dimOpacity={0.12} blurAmount={1.5}>
              <h2>בוא נגיד את מה שאף אחד לא אוהב להגיד בקול.</h2>
              <p>
                העובדים שלך כבר משתמשים ב-ChatGPT. גם אם לא אישרת, גם אם אין נוהל. הם מדביקים מיילים,
                טיוטות, לפעמים רשימת לקוחות שלמה, כי זה חוסך להם זמן והם רוצים לעבוד מהר.
              </p>
              <p>
                וברוב המקרים זה בסדר גמור. אבל יש רגע אחד, הדבקה אחת של מידע רגיש לכלי חיצוני, שהופך
                להדלפה שאי אפשר להחזיר. ומאז תיקון 13 לחוק הגנת הפרטיות (אוגוסט 2025), הדלפה כזו היא כבר
                לא רק נזק מול לקוח, היא חשיפה לקנסות של מאות אלפי שקלים.
              </p>
              <p>
                אנחנו לא אוסרים ולא מפחידים. בונים לך תוכנית מסודרת: מבינים איפה אתה חשוף, כותבים מדיניות,
                מיישרים קו עם החוק, ומדריכים את הצוות.
              </p>
              <p className="sp-narrative-highlight">
                ובלב הכל, שיטה אחת שהעובדים באמת זוכרים: הרמזור. ירוק זורם, צהוב רק בבית, אדום רק אחרי התממה.
              </p>
            </ScrollTextHighlight>
            <video className="sp-burn-video" src="/burning-money.mp4" autoPlay loop muted playsInline />
          </div>
        </div>
      </section>

      {/* ──── THE TRAFFIC LIGHT (signature) ──── */}
      <section className="sp2-section" id="ramzor">
        <div className="container">
          <ScrollReveal direction="up">
            <SectionHeader eyebrow="שכבת ההדרכה" titleHtml="מודל הרמזור.<br>ככה הצוות באמת זוכר." />
            <p className="sp2-lead" style={{ maxWidth: 720, margin: '0 auto 2.5rem', textAlign: 'center' }}>
              מדיניות של עשרים עמודים אף אחד לא זוכר. אז את כל הכללים אנחנו מזקקים לשיטה אחת שהעובד
              מיישם בשנייה: לפני כל הדבקה לכלי AI הוא שואל, מה הצבע של המידע הזה? זו שכבת ההדרכה בתוך
              התוכנית, החלק שגורם לכל השאר לעבוד בפועל.
            </p>
          </ScrollReveal>
          <ScrollReveal direction="up" stagger staggerDelay={0.1}>
            <div className="ramzor-grid">
              {RAMZOR.map((r) => (
                <div key={r.tag} className={`ramzor-card ramzor-${r.cls}`}>
                  <div className="ramzor-head">
                    <span className="ramzor-dot" aria-hidden="true" />
                    <span className="ramzor-tag">{r.tag}</span>
                  </div>
                  <div className="ramzor-rule">{r.rule}</div>
                  <ul className="ramzor-items">
                    {r.items.map((it) => <li key={it}>{it}</li>)}
                  </ul>
                  <p className="ramzor-note">{r.note}</p>
                </div>
              ))}
            </div>
          </ScrollReveal>
          <ScrollReveal direction="up">
            <p className="sp2-lead" style={{ maxWidth: 720, margin: '2.5rem auto 0', textAlign: 'center' }}>
              <strong>בספק? מחמירים.</strong> עדיף להתמים יותר מאשר לחשוף. זה הכלל היחיד שצריך לזכור מעבר לשלושת הצבעים. רוצה להעמיק? <a href="/articles/ai-data-security-guide">המדריך המלא לאבטחת מידע ב-AI</a>.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 3. PAIN POINTS ──── */}
      <PainSection
        title="מכירים את הסיפור?"
        cards={[
          {
            title: 'Shadow AI, שימוש מתחת לרדאר',
            text: 'העובדים כבר משתמשים ב-AI, רק שאתה לא יודע באילו כלים, עם איזה מידע ולאן הוא זורם. מה שלא רואים, לא שולטים בו. הילדים הטובים מוציאים את זה לאור ומסדירים.',
          },
          {
            title: 'הדלפה בהדבקה אחת',
            text: 'מספיק עובד אחד שמדביק רשימת לקוחות או מסמך רגיש לכלי חיצוני, והמידע כבר בחוץ. בלי כוונה רעה, בלי דרך חזרה. הרמזור מונע בדיוק את הרגע הזה.',
          },
          {
            title: 'אין מדיניות, אז כולם מנחשים',
            text: 'בלי כללים ברורים, כל עובד ממציא לעצמו מה מותר. חלק נזהרים מדי ולא משתמשים בכלל, חלק מדביקים הכל. הילדים הטובים כותבים לך מדיניות AI פשוטה שכולם מבינים.',
          },
        ]}
      />

      {/* ──── 4. "בלי סיפורים מומצאים" (במקום ביקורות מזויפות) ──── */}
      <section className="sp-narrative">
        <div className="container">
          <ScrollReveal direction="up">
            <SectionHeader eyebrow="שקיפות" titleHtml="בלי המלצות<br>שהמצאנו לעצמנו." />
          </ScrollReveal>
          <ScrollReveal direction="up">
            <p className="sp2-lead" style={{ maxWidth: 760, margin: '0 auto', textAlign: 'center' }}>
              אבטחת מידע ב-AI זה נושא טרי, אז לא תמצא כאן עשרים ביקורות נלהבות שכתבנו לעצמנו. מה שכן
              יש: את מודל הרמזור בנינו והעברנו בקורס אבטחת מידע לרשויות מקומיות, מול עשרות עובדים
              אמיתיים. ברגע שיהיו תוצאות של לקוחות עסקיים לספר עליהן, הן יופיעו כאן עם שם ועם מספר. עד
              אז, עדיף לנו להגיד לך את האמת מאשר למכור לך סיפור.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ──── 5. LEAD FORM, SOFT ──── */}
      <ScrollReveal direction="up">
        <LeadForm variant="soft" />
      </ScrollReveal>

      {/* ──── 6. CONSTELLATION ──── */}
      <AiSecurityConstellation />

      {/* ──── 7. TIMELINE ──── */}
      <AiSecurityTimeline />

      {/* ──── 8. SUB-SERVICES GRID (flip cards) ──── */}
      <section className="sp2-section">
        <div className="container">
          <ScrollReveal direction="up">
            <h2 className="sp2-section-title">מה כוללת התוכנית</h2>
            <p className="sp2-lead">שמונה רכיבים, מאבחון מה דולף ועד ציות לחוק. בוחרים את מה שהעסק צריך, לא חייבים הכל ביחד.</p>
          </ScrollReveal>
          <ScrollReveal direction="up" stagger staggerDelay={0.08}>
            <div className="sp-services-grid">
              {[
                { icon: '🕵', title: 'אודיט Shadow AI', desc: 'ממפים אילו כלי AI כבר בשימוש בעסק, עם איזה מידע, ולאן הוא זורם. מגלים איפה נקודות הדליפה האמיתיות.' },
                { icon: '📊', title: 'הערכת סיכונים', desc: 'בוחנים את החשיפה על המידע, הפרטיות וכלי צד ג׳. יודעים בדיוק מה הסיכון ואיפה, לא תחושת בטן.' },
                { icon: '📋', title: 'מדיניות AI (AUP)', desc: 'נוהל שימוש כתוב בעברית פשוטה: מה מותר, מי מאשר, מה אסור. קצר, ברור, ואפשר באמת לאכוף.' },
                { icon: '⚖️', title: 'ציות תיקון 13', desc: 'מיפוי השימוש ב-AI מול חוק הגנת הפרטיות המעודכן. מה חובה, ממונה פרטיות, ואיך לא לחטוף קנס.' },
                { icon: '🎓', title: 'הדרכת עובדים + רמזור', desc: 'סדנה קצרה שבה כל עובד יוצא עם מודל הרמזור בראש ועם שלוש השאלות לפני כל הדבקה. שימוש בטוח, לא פחד.' },
                { icon: '🔑', title: 'המלצות בקרה', desc: 'איך לצמצם חשיפה בפועל: הרשאות, התממה, הגדרות פרטיות בכל מנוע, ועקרונות DLP, בלי לקנות מערכת יקרה.' },
                { icon: '✅', title: 'בדיקת ספקים', desc: 'עוברים על כלי ה-AI שאתה שוקל, ואומרים לך אילו בטוח לאשר לעובדים ואילו עדיף להימנע מהם.' },
                { icon: '🔄', title: 'סקירה וליווי', desc: 'סקירה רבעונית וליווי שוטף כשעולות שאלות או כלים חדשים. ממונה AI במיקור חוץ, בלי לגייס תקן.' },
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
        lead="לא אוויר ולא מצגת. בסוף הדרך יש לך מסמכים, נהלים וצוות מיומן, דברים שאפשר להצביע עליהם ולהראות גם לרגולטור."
        gridClassName="sp-grid-3"
        stats={[
          { value: 8, suffix: ' רכיבים', label: 'מאבחון ועד ליווי שוטף' },
          { value: 3, suffix: ' צבעים', label: 'מודל רמזור שהצוות זוכר' },
          { value: 450, suffix: ' ₪', label: 'לשעה, במקום פי 3-6 ב-Big Four' },
        ]}
        features={[
          { title: 'דוח אודיט Shadow AI', text: 'תמונה ברורה של אילו כלי AI בשימוש, עם איזה מידע, ואיפה בדיוק החשיפה.' },
          { title: 'מסמך מדיניות AI', text: 'נוהל שימוש כתוב ומוכן לאכיפה, בעברית פשוטה שכל עובד מבין.' },
          { title: 'דוח פערי תיקון 13', text: 'מה חובה לפי החוק, איפה אתה חשוף, ומה הצעדים לסגור את הפער.' },
          { title: 'רמזור מותאם למחלקה', text: 'כרטיס רמזור ספציפי לכל אגף, מוכן לתלייה ליד המסך.' },
          { title: 'סדנת הדרכת עובדים', text: 'כל עובד יוצא עם הרמזור ושלוש השאלות. אפשר גם מוקלט לעובדים חדשים.' },
          { title: 'רשימת כלים מאושרים', text: 'אילו כלי AI בטוח לאשר לעובדים, ואילו עדיף להימנע מהם.' },
        ]}
      />

      {/* ──── 10. NARRATIVE #2, "למה המחיר" ──── */}
      <section className="sp-narrative">
        <div className="container">
          <ScrollTextHighlight className="sp-narrative-block" dimOpacity={0.12} blurAmount={1.5}>
            <h2>למה זה פשוט כל כך? מה הקאץ׳?</h2>
            <p>
              אין קאץ׳. רוב עולם אבטחת המידע אוהב לסבך: מסמכים של מאה עמודים, ז׳רגון מפחיד, ופרויקט
              שנמשך חצי שנה. בסוף העובדים לא זוכרים כלום וממשיכים להדביק מה שבא להם.
            </p>
            <p>
              הילדים הטובים עושים הפוך. לוקחים את כל זה ומזקקים לשלושה צבעים ולשלוש שאלות. כי שיטה
              שעובד זוכר שווה יותר ממדיניות מושלמת שאף אחד לא קורא.
            </p>
            <p className="sp-narrative-highlight">
              החל מ-450 ₪ לשעה, או מחיר קבוע לפרויקט. בלי חוזה, בלי דמי הקמה.
            </p>
          </ScrollTextHighlight>
        </div>
      </section>

      {/* ──── 11. FOR WHO ──── */}
      <ForWhoSection
        yes={[
          'העובדים שלך כבר משתמשים ב-AI, עם או בלי אישור',
          'אתה עובד עם מידע של לקוחות, מטופלים או עובדים',
          'אתה רוצה ליהנות מ-AI בלי לפחד מהדלפה',
          'עסק קטן, ארגון או צוות שרוצה כללים ברורים',
        ]}
        no={[
          'אתה מחפש אישור גורף ש-AI "בטוח ב-100 אחוז", אין דבר כזה',
          'אתה רוצה לאסור AI לגמרי, אנחנו דווקא בעד שימוש נכון',
          'אין בעסק שום מידע רגיש ושום לקוח, אז פחות דחוף',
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
              <PackageCard pkg={secPkg} />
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
        'שיטה שעובדים באמת זוכרים',
        'בלי לעצור את העבודה',
        'מותאם לעסק קטן ולארגון',
        'שיחת אבחון ראשונה חינם',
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
              <FAQItem question="אז אסור לעובדים להשתמש ב-ChatGPT?">
                <p>להפך. מותר ומומלץ, בכלי הנכון ולפי הרמזור. המטרה היא שימוש חכם, לא איסור. אנחנו נותנים לעובדים ביטחון להשתמש, במקום פחד.</p>
              </FAQItem>
              <FAQItem question="מה זה תיקון 13 ולמה זה דחוף עכשיו?">
                <p>תיקון 13 לחוק הגנת הפרטיות נכנס לתוקף באוגוסט 2025, ונתן לרשות להגנת הפרטיות שיניים: קנסות של מאות אלפי ואף מיליוני שקלים, וחובת מינוי ממונה פרטיות לחלק מהארגונים. שימוש לא נכון ב-AI עם מידע אישי הוא בדיוק סוג החשיפה שהחוק מכוון אליו. אנחנו ממפים את השימוש שלך מול הדרישות ומראים איפה לסגור פערים.</p>
              </FAQItem>
              <FAQItem question="אתם עושים גם בקרות טכניות או רק הדרכה?">
                <p>שניהם. ההדרכה והרמזור הם שכבת האנשים, ולצידם אנחנו ממליצים על בקרות מעשיות: הרשאות, הגדרות פרטיות בכל מנוע, התממה ועקרונות DLP. אנחנו לא מוכרים לך מערכת יקרה, אנחנו אומרים לך מה באמת צריך ומה אפשר לעשות עם מה שכבר יש לך.</p>
              </FAQItem>
              <FAQItem question="במה אתם שונים מעורך דין או מחברת ייעוץ גדולה?">
                <p>עורך דין ייתן לך חוות דעת משפטית יבשה. חברת Big Four תיקח 400 עד 800 דולר לשעה ותשאיר אותך עם מצגת. אנחנו הילדים הטובים: מחיר שפוי, שפה פשוטה, וחשוב מכל, יישום בפועל שהעובדים שלך באמת מיישמים. לא מסמך שנשאר במגירה.</p>
              </FAQItem>
              <FAQItem question="זה מתאים לעסק קטן או רק לארגונים גדולים?">
                <p>לשניהם. הקריטריונים זהים, רק ההיקף משתנה. עסק קטן מקבל אבחון, מדיניות קצרה וסדנת רמזור. ארגון מקבל גם מיפוי לכל אגף, ציות תיקון 13 מלא וליווי רבעוני.</p>
              </FAQItem>
              <FAQItem question="כמה זה עולה?">
                <p>החל מ-450 ₪ לשעה, או מחיר קבוע לפרויקט כשהיקף העבודה ברור. בשיחת אבחון קצרה נבין מה אתה צריך ונגיד לך מספר, בלי הפתעות.</p>
              </FAQItem>
              <FAQItem question="מי מעביר את זה?">
                <p>ערן ורון, אישית. את מודל הרמזור בנינו והעברנו בקורס אבטחת מידע ל-AI לרשויות מקומיות, אז זה לא תיאוריה, זה מה שעבד בשטח מול עשרות עובדים.</p>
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
        title="בוא נוריד את הפחד מ-AI, בלי לוותר על הזהירות."
        subtitle="הילדים הטובים מחכים לשיחה. שיחת אבחון ראשונה בחינם, נבין איפה העסק שלך עומד מול הסיכונים, ונראה לך איך הרמזור הופך את זה לפשוט. בלי התחייבות, בלי טלפון מכירות אגרסיבי."
        ctaHref={wa}
        ctaText="לשיחת אבחון בוואטסאפ"
      />
    </div>
  );
}
