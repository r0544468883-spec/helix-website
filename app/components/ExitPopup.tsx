'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { SITE } from '@/lib/site';

const TIME_FALLBACK_MS = 45 * 1000; // show after 45s if nothing else triggered first
const SCROLL_TRIGGER = 0.45; // …or once the visitor scrolls 45% down the page
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // don't nag again for 7 days after dismiss
const STORAGE_KEY = 'helix-popup-dismissed-at';

// Lightweight event push to GTM/GA dataLayer (Analytics.tsx wires GTM/GA).
// Silently no-ops if no tag manager is present or consent wasn't granted.
function track(event: string, extra?: Record<string, unknown>) {
  try {
    const w = window as unknown as { dataLayer?: Array<Record<string, unknown>> };
    w.dataLayer?.push({ event, ...extra });
  } catch (_e) { /* noop */ }
}

/* ── Community invite (default, every page) ──────────────────────────── */
function CommunityPopup({ onDismiss }: { onDismiss: (reason: string) => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss('escape'); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onDismiss]);

  return createPortal(
    <div
      className="exit-popup-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onDismiss('overlay'); }}
    >
      <div className="exit-popup-card">
        <button className="exit-popup-close" aria-label="סגירה" onClick={() => onDismiss('close')}>✕</button>
        <div className="exit-popup-badge">הבית לעסקים קטנים</div>

        <div className="exit-popup-header">
          <div className="exit-popup-icon">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <h3 className="exit-popup-title">לנהל עסק קטן זה לא חייב להיות לבד</h3>
          <p className="exit-popup-sub">
            הבית לעסקים קטנים של HELIX: קהילה חיה של בעלי עסקים, יחד עם ארגז כלים
            אמיתי שגדל כל הזמן. בחינם.
          </p>
        </div>

        <div className="exit-popup-body">
          <ul className="exit-popup-benefits">
            <li>ספריית סקילים ענקית, 300+ סוכני AI מוכנים לעסק שלכם.</li>
            <li>מערכת CRM חינמית, מיניסייט אישי ועוד כלים לניהול העסק.</li>
            <li>שאלות ותשובות וקהילה חיה של בעלי עסקים, לא לבד.</li>
          </ul>
          <a
            href="https://chat.whatsapp.com/KTot0YVP3Mo9eOJWXQt0nB"
            target="_blank"
            rel="noopener noreferrer"
            className="exit-popup-cta"
            onClick={() => { track('community_popup_join_click', { popup_mode: 'business-home' }); onDismiss('join'); }}
          >
            מצטרפים לבית לעסקים קטנים, חינם ←
          </a>
          <a
            href="/community"
            className="exit-popup-secondary"
            style={{ display: 'block', textAlign: 'center', textDecoration: 'underline' }}
            onClick={() => { track('community_popup_join_click', { popup_mode: 'pergunim-secondary' }); onDismiss('join'); }}
          >
            וממליצים גם: קהילת הפרגונים, חשיפה אמיתית לפוסטים שלכם ברשתות
          </a>
          <button className="exit-popup-secondary" onClick={() => onDismiss('later')}>
            אולי אחר כך
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ── GEO lead offer (targeted, /ai-checker only) ─────────────────────── */
function GeoPopup({ onDismiss }: { onDismiss: (reason: string) => void }) {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', interest: 'בדיקת GEO / נראות ב-AI' });

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss('escape'); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onDismiss]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = `שלום, השארתי פרטים באתר helix.co.il\nשם: ${form.name}\nטלפון: ${form.phone}\nמעניין אותי: ${form.interest || 'לא צוין'}\nמבצע: GEO שוטף, 2,500 ₪/חודש`;
    window.open(`https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    track('geo_popup_submit', { popup_mode: 'geo' });
    setSubmitted(true);
    setTimeout(() => onDismiss('submit'), 2000);
  };

  return createPortal(
    <div className="exit-popup-overlay" onClick={(e) => { if (e.target === e.currentTarget) onDismiss('overlay'); }}>
      <div className="exit-popup-card">
        <button className="exit-popup-close" aria-label="סגירה" onClick={() => onDismiss('close')}>✕</button>
        <div className="exit-popup-badge">בדיקת GEO חינם</div>

        {submitted ? (
          <div className="exit-popup-body" style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div style={{ fontSize: '3rem', marginBottom: 16 }}>✓</div>
            <h3 className="exit-popup-title">תודה!</h3>
            <p className="exit-popup-sub">נחזור אליכם תוך 30 דקות בימי עסקים.</p>
          </div>
        ) : (
          <>
            <div className="exit-popup-header">
              <div className="exit-popup-icon">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
              </div>
              <h3 className="exit-popup-title">רוצים ש-ChatGPT ימליץ על העסק שלכם?</h3>
              <p className="exit-popup-sub">
                השאירו פרטים ונראה לכם בדיוק איך לגרום למנועי ה-AI למצוא ולהמליץ עליכם, אבחון GEO ראשוני חינם.
              </p>
              <div className="exit-popup-offer">
                <span className="exit-popup-offer-tag">מבצע למי שביצע בדיקה</span>
                <div className="exit-popup-offer-price">
                  <strong>2,500 ₪</strong> / חודש
                </div>
                <span className="exit-popup-offer-note">GEO שוטף, ניהול הנראות שלכם במנועי ה-AI. בלי חוזה.</span>
              </div>
            </div>

            <form className="exit-popup-body" onSubmit={handleSubmit}>
              <div className="exit-popup-field">
                <label>שם מלא *</label>
                <input type="text" placeholder="שם מלא" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="exit-popup-field">
                <label>טלפון *</label>
                <input type="tel" placeholder="050-123-4567" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" />
              </div>
              <div className="exit-popup-consent">
                <input type="checkbox" id="popup-consent" required />
                <label htmlFor="popup-consent">
                  אני מסכים ל<a href="/privacy" target="_blank">מדיניות הפרטיות</a> ול<a href="/privacy" target="_blank">תנאי השימוש</a>
                </label>
              </div>
              <button type="submit" className="exit-popup-cta">קבלו אבחון GEO חינם ←</button>
            </form>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

// Focused single-goal pages where the global community popup would compete
// with the page's own conversion goal, suppress it there. The community page
// itself is included, no point inviting someone who's already on it.
const DISABLED_PATHS = ['/', '/startups/readiness', '/community', '/matana'];

export default function ExitPopup() {
  const [show, setShow] = useState(false);
  const pathname = usePathname();
  const isGeo = pathname === '/ai-checker';
  const mode = isGeo ? 'geo' : 'community';

  useEffect(() => {
    // Force-show hatch for testing: ?popup=1 shows immediately, ignoring the
    // cooldown, disabled paths, and triggers. Harmless in production.
    try {
      if (new URLSearchParams(window.location.search).has('popup')) {
        setShow(true);
        return;
      }
    } catch (_e) { /* noop */ }

    if (DISABLED_PATHS.includes(pathname)) return;

    try {
      const at = Number(localStorage.getItem(STORAGE_KEY) || 0);
      if (at > 0 && Date.now() - at < COOLDOWN_MS) return;
    } catch (_e) { /* noop */ }

    let done = false;
    const trigger = () => {
      if (done) return;
      done = true;
      cleanup();
      setShow(true);
    };

    // 1) Exit-intent, desktop only: pointer leaves the viewport toward the top.
    const onMouseOut = (e: MouseEvent) => {
      if (e.clientY <= 0 && !e.relatedTarget) trigger();
    };
    // 2) Scroll depth: 45% of the scrollable page.
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable > 0 && window.scrollY / scrollable >= SCROLL_TRIGGER) trigger();
    };
    // 3) Time fallback.
    const timer = setTimeout(trigger, TIME_FALLBACK_MS);

    function cleanup() {
      clearTimeout(timer);
      document.removeEventListener('mouseout', onMouseOut);
      window.removeEventListener('scroll', onScroll);
    }

    document.addEventListener('mouseout', onMouseOut);
    window.addEventListener('scroll', onScroll, { passive: true });
    return cleanup;
  }, [pathname]);

  useEffect(() => {
    if (show) track('community_popup_shown', { popup_mode: mode, path: pathname });
  }, [show, mode, pathname]);

  const dismiss = useCallback((reason: string) => {
    setShow(false);
    if (reason !== 'join' && reason !== 'submit') {
      track('community_popup_dismiss', { popup_mode: mode, reason });
    }
    try { localStorage.setItem(STORAGE_KEY, String(Date.now())); } catch (_e) { /* noop */ }
  }, [mode]);

  // Always render a hidden marker so we know the component mounted.
  return (
    <>
      <div data-exit-popup="mounted" style={{ display: 'none' }} />
      {show && (isGeo ? <GeoPopup onDismiss={dismiss} /> : <CommunityPopup onDismiss={dismiss} />)}
    </>
  );
}
