import ScrollReveal from '../components/ScrollReveal';
import HeroBubbles from '../components/HeroBubbles';
import GuideLeadClient from './GuideLeadClient';
import type { GalleryImage, GuideConfig } from '@/lib/guides';

// Reusable free-guide landing page. Each guide is just a GuideConfig object
// (see lib/guides.ts) plus its PDF. The brand block and the "מי אנחנו" section
// are constant across the whole series so every guide feels the same.

const WA_NUMBER = '972544468883';
const DEFAULT_TRUST =
  'כתבנו את זה כי אנחנו הילדים הטובים של עולם הדיגיטל, ובא לנו שתדעו לפני כולם. בלי גלולות קסם, בלי טריקים. רק מה שבאמת עובד.';

// One proof card: real output image + short caption. Lazy-loaded, Hebrew alt,
// aspect class controls the crop so mixed ratios still read as one designed grid.
function GalleryCard({ img, label }: { img: GalleryImage; label?: string }) {
  return (
    <figure className={`guide-gallery-card guide-gallery-${img.aspect}`}>
      <div className="guide-gallery-frame">
        {label && <span className="guide-ba-badge">{label}</span>}
        <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
      </div>
      <figcaption>{img.caption}</figcaption>
    </figure>
  );
}

export default function GuidePage({ config }: { config: GuideConfig }) {
  const waHref = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(config.waText)}`;
  const source = `/guides/${config.slug}`;

  return (
    <main className="guide-lp" dir="rtl">
      <section className="guide-hero">
        <HeroBubbles />
        <ScrollReveal>
          <div className="guide-hero-inner">
            <span className="guide-badge">{config.badge}</span>
            <h1 className="guide-h1">{config.h1}</h1>
            <p className="guide-sub">{config.sub}</p>
            {config.videoUrl && (
              <video
                className="guide-hero-video"
                src={config.videoUrl}
                poster={config.meta.cover}
                autoPlay
                muted
                loop
                playsInline
                controls
                preload="auto"
              />
            )}
            <div className="guide-hero-brand">
              <p className="guide-brand-lead">HELIX, כל מה שעסק קטן צריך, במקום אחד.</p>
              <p>
                שיווק, פיתוח עסקי ומכירות, לצד כלים, תוכנות, בוטים ואוטומציות. ה-AI חתך לנו 60% מהעלויות,
                וההנחה עוברת ישר אליכם: החל מ-1,250 ₪ לחודש, בלי חוזה.
              </p>
              <p className="guide-brand-tag">מבטיחים פחות, מספקים יותר.</p>
            </div>
            <GuideLeadClient
              pdfUrl={config.pdfUrl}
              pdfName={config.pdfName}
              source={source}
              community={config.community}
            />
            <div className="guide-alt">
              <span className="guide-or">או, אם אתם כבר מוכנים</span>
              <a className="guide-wa" href={waHref} target="_blank" rel="noopener noreferrer">
                דברו איתנו עכשיו בוואטסאפ
              </a>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {config.gallery && (
        <section className="guide-gallery" aria-label={config.gallery.heading}>
          <ScrollReveal>
            <div>
              <h2 className="guide-h2">{config.gallery.heading}</h2>
              {config.gallery.sub && <p className="guide-sub">{config.gallery.sub}</p>}
              {config.gallery.beforeAfter && (
                <div className="guide-ba-grid">
                  <GalleryCard img={config.gallery.beforeAfter.before} label="לפני" />
                  <GalleryCard img={config.gallery.beforeAfter.after} label="אחרי" />
                </div>
              )}
              <div className="guide-gallery-grid">
                {config.gallery.items.map((img) => (
                  <GalleryCard key={img.src} img={img} />
                ))}
              </div>
            </div>
          </ScrollReveal>
        </section>
      )}

      <section className="guide-inside">
        <ScrollReveal>
          <div>
            <h2 className="guide-h2">מה יש במדריך</h2>
            <ul className="guide-inside-list">
              {config.inside.map((item) => (
                <li key={item}><span className="guide-check" aria-hidden="true">✓</span>{item}</li>
              ))}
            </ul>
            <p className="guide-trust">{config.trust || DEFAULT_TRUST}</p>
          </div>
        </ScrollReveal>
      </section>

      {config.funnel && (
        <section className="guide-inside" style={{ background: 'rgba(31,230,160,0.05)' }}>
          <ScrollReveal>
            <div>
              <h2 className="guide-h2">{config.funnel.heading}</h2>
              <p className="guide-sub">{config.funnel.sub}</p>
              <a
                className="guide-wa"
                href={config.funnel.ctaHref}
                style={{ marginTop: 10, display: 'inline-block' }}
              >
                {config.funnel.ctaLabel}
              </a>
              {config.funnel.note && <p className="guide-trust">{config.funnel.note}</p>}
              {config.community && (
                <p className="guide-trust" style={{ marginTop: 14 }}>
                  לא בא לכם בדיקה עכשיו?{' '}
                  <a
                    href={config.community.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="guide-done-link"
                  >
                    הצטרפו לקהילת בעלי העסקים הקטנים ←
                  </a>
                </p>
              )}
            </div>
          </ScrollReveal>
        </section>
      )}

      <section className="guide-about">
        <ScrollReveal>
          <div>
            <h2 className="guide-h2">מי אנחנו</h2>
            <p className="guide-about-lead">
              אנחנו HELIX, הילדים הטובים של עולם הדיגיטל. מבטיחים פחות, מספקים יותר.
            </p>
            <div className="guide-about-grid">
              <div className="guide-about-card">
                <h3>מה אנחנו עושים</h3>
                <p>מביאים לעסקים לקוחות. פיתוח עסקי, שיווק, מכירות ואוטומציות, הכל עם בינה מלאכותית שעובדת בשטח, לא בסלייד.</p>
              </div>
              <div className="guide-about-card">
                <h3>בשביל מי אנחנו כאן</h3>
                <p>לעסקים קטנים, יזמים וסטארטאפים שרוצים לגדול, בלי לשרוף תקציב על ניחושים ובלי באזוורדס.</p>
              </div>
              <div className="guide-about-card">
                <h3>מה אנחנו לא</h3>
                <p>לא מבטיחים קסמים, לא מוכרים אוויר, ולא נועלים אתכם בחוזים. אם משהו לא מתאים לכם, נגיד לכם.</p>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {config.community && (
        <section className="guide-community-section">
          <ScrollReveal>
            <div>
              <span className="guide-badge">קהילה חינם</span>
              <h2 className="guide-h2">{config.community.heading}</h2>
              <p className="guide-sub">{config.community.sub}</p>
              {config.community.benefits && (
                <ul className="guide-inside-list guide-community-benefits">
                  {config.community.benefits.map((b) => (
                    <li key={b}>
                      <span className="guide-check" aria-hidden="true">✓</span>
                      {b}
                    </li>
                  ))}
                </ul>
              )}
              <a
                className="btn btn-primary guide-community-btn"
                href={config.community.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {config.community.ctaLabel}
              </a>
              {config.community.secondary && (
                <p className="guide-trust" style={{ marginTop: 14 }}>
                  <a href={config.community.secondary.url} className="guide-done-link">
                    {config.community.secondary.label}
                  </a>
                </p>
              )}
            </div>
          </ScrollReveal>
        </section>
      )}
    </main>
  );
}
