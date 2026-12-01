/**
 * ClientsGrid — רצועת לוגואים של לקוחות אמיתיים (הוכחה חברתית), משותפת לכל הדפים.
 *
 * מקור: חולץ מה-section המוטמע שהיה רק בדף unique-offer, כדי שנתחזק מקום אחד
 * ושיופיע בדף הבית ובכל דפי הנחיתה. ה-CSS עצמאי (scoped ב-`hxcg-*`) כך
 * שהקומפוננטה עובדת בכל דף בלי תלות ב-globals.css. הרקע הבהיר של כל אריח
 * (chip) מבטיח שלוגו צבעוני או כהה יהיה קריא על הרקע הכהה של האתר.
 *
 * כדי להוסיף/להסיר לקוח — עורכים את CLIENT_LOGOS כאן בלבד, וזה מתעדכן בכל הדפים.
 */
export type ClientLogo = { src: string; alt: string };

export const CLIENT_LOGOS: ClientLogo[] = [
  { src: '/clients/cob.png', alt: 'Career on Board' },
  { src: '/clients/datavision.jpg', alt: 'DATAVISION' },
  { src: '/clients/hakol-barosh.webp', alt: 'הכל בראש' },
  { src: '/clients/shoval.jpg', alt: 'שובל התנועה' },
  { src: '/clients/hatuka.webp', alt: 'חתוקה מנעולים' },
];

export default function ClientsGrid({
  title = 'עסקים שכבר עובדים איתנו',
}: {
  title?: string;
}) {
  return (
    <section className="hxcg-band">
      <style>{`
        .hxcg-band { padding: 34px 0; border-top: 1px solid rgba(255,255,255,0.06); border-bottom: 1px solid rgba(255,255,255,0.06); background: rgba(255,255,255,0.015); }
        .hxcg-title { text-align: center; font-size: 0.9rem; font-weight: 600; letter-spacing: 0.02em; color: var(--text-muted, #9ca3af); margin: 0 0 22px; }
        .hxcg-marquee {
          overflow: hidden; width: 100%; direction: ltr;
          -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
          mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
        }
        .hxcg-track { display: flex; align-items: center; width: max-content; animation: hxcg-scroll 32s linear infinite; }
        .hxcg-marquee:hover .hxcg-track { animation-play-state: paused; }
        .hxcg-chip {
          flex: 0 0 auto; margin-right: 22px;
          display: inline-flex; align-items: center; justify-content: center;
          height: 96px; min-width: 160px; padding: 16px 28px;
          background: #fff; border-radius: 16px; box-shadow: 0 10px 28px -14px rgba(0,0,0,0.55);
        }
        .hxcg-chip img { max-height: 62px; max-width: 200px; width: auto; height: auto; object-fit: contain; display: block; }
        @keyframes hxcg-scroll { to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) {
          .hxcg-track { animation: none; flex-wrap: wrap; justify-content: center; width: auto; }
        }
        @media (max-width: 640px) {
          .hxcg-chip { height: 74px; min-width: 120px; padding: 12px 18px; margin-right: 14px; }
          .hxcg-chip img { max-height: 48px; max-width: 150px; }
        }
      `}</style>
      {title ? (
        <div className="container">
          <p className="hxcg-title">{title}</p>
        </div>
      ) : null}
      <div className="hxcg-marquee">
        <div className="hxcg-track">
          {[...CLIENT_LOGOS, ...CLIENT_LOGOS].map((l, i) => (
            <div key={`${l.alt}-${i}`} className="hxcg-chip" aria-hidden={i >= CLIENT_LOGOS.length || undefined}>
              {/* plain img: works for any path/aspect without per-logo sizing */}
              <img src={l.src} alt={l.alt} loading="lazy" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
