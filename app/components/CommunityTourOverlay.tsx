'use client';

import { useEffect, useState, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';

// Cross-site leg of the community's guided tour. The community hands off here
// with ?helixtour=<index>&ret=<community-return>. We walk the member through the
// free tools one after another, all on helix.co.il (one "next" per tool), and
// return to the community tour after the last one. Renders nothing otherwise.

const TOOLS = [
  { path: '/ai-checker', title: 'בדיקת נראות ב-AI (GEO)', desc: 'האם ChatGPT ממליץ עליכם או על המתחרה?' },
  { path: '/free-tools/ai-context', title: 'אבחון AI לעסק', desc: 'ציון בשלות, שלוש הזדמנויות ותוכנית 90 יום.' },
  { path: '/free-tools/content', title: 'בדיקת תוכן', desc: 'ניתוח פוסטים מנצחים ובניית תוכן חדש.' },
  { path: '/free-tools/ads-scan', title: 'בדיקת בזבוז בפרסום', desc: 'כמה אתם מבזבזים על מודעות גוגל ומטא.' },
  { path: '/free-tools/sales', title: 'פלייבוק מכירות', desc: 'ICP, משפך ותסריט שיחה מלא.' },
  { path: '/free-tools/cold-email-optimizer', title: 'בדיקת מייל קר', desc: 'ציון, תיקונים וכתיבה מחדש של המייל.' },
  { path: '/free-tools/icp-list-filter', title: 'סינון לידים מול ICP', desc: 'הדביקו רשימה וקבלו סיווג התאמה לכל שורה.' },
  { path: '/free-tools/differentiation', title: 'בדיקת בידול עסקי', desc: 'ניתוח אסטרטגי: במה אתם שונים ולמה זה חשוב.' },
  { path: '/free-tools/gtm-intelligence', title: 'מודיעין GTM', desc: 'ICP, מודל TAM ו-battlecard מול מתחרים.' },
  { path: '/tools/roi-calculator', title: 'מחשבון ROI', desc: 'מתי מנוי HELIX מחזיר את עצמו.' },
];

const EM = '#10b981';

function Inner() {
  const sp = useSearchParams();
  const raw = sp.get('helixtour');
  const ret = sp.get('ret') || '';
  const back = sp.get('back') || '';
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  if (raw === null || !mounted) return null;
  const idx = Math.min(Math.max(parseInt(raw, 10) || 0, 0), TOOLS.length - 1);
  const t = TOOLS[idx];
  const isLast = idx === TOOLS.length - 1;

  const goTool = (i: number) => {
    window.location.href = `${TOOLS[i].path}?helixtour=${i}&ret=${encodeURIComponent(ret)}&back=${encodeURIComponent(back)}`;
  };
  const finish = () => { window.location.href = ret || '/'; };
  const next = () => (isLast ? finish() : goTool(idx + 1));
  // Back from the first tool returns to the community tour step before the tools.
  const prev = () => (idx > 0 ? goTool(idx - 1) : (back ? (window.location.href = back) : finish()));

  return createPortal(
    <div dir="rtl" role="dialog" aria-label="סיור הכלים">
      {/* Light click-through dim so the tool stays fully usable. */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 2147482000, background: 'rgba(2,6,5,0.42)', pointerEvents: 'none' }} />

      {/* Persistent bottom nav bar across the tool pages. */}
      <div style={{ position: 'fixed', insetInline: 0, bottom: 0, zIndex: 2147482001, display: 'flex', justifyContent: 'center', padding: '0 12px calc(14px + env(safe-area-inset-bottom, 0px))', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', width: '100%', maxWidth: 580, background: '#121816', border: `1px solid ${EM}55`, borderRadius: 16, boxShadow: '0 20px 50px rgba(0,0,0,.55)', overflow: 'hidden' }}>
          <div style={{ height: 3, background: `linear-gradient(90deg, ${EM}, #e0a62e, ${EM})` }} />
          {/* progress */}
          <div style={{ height: 4, background: 'rgba(255,255,255,.08)' }}>
            <div style={{ height: '100%', width: `${((idx + 1) / TOOLS.length) * 100}%`, background: EM }} />
          </div>
          <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: EM, background: `${EM}1f`, border: `1px solid ${EM}40`, padding: '2px 9px', borderRadius: 999, whiteSpace: 'nowrap' }}>כלי {idx + 1}/{TOOLS.length}</span>
                <strong style={{ fontSize: 15, color: '#eafff6' }}>{t.title}</strong>
              </div>
              <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#9fb4ab', lineHeight: 1.45 }}>{t.desc} התנסו בכלי, וכשתרצו המשיכו.</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button onClick={prev} aria-label="הקודם" style={{ minWidth: 42, height: 42, borderRadius: 11, border: `1px solid ${EM}44`, background: 'transparent', color: '#eafff6', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>→</button>
              <button onClick={next} style={{ minHeight: 42, padding: '0 16px', borderRadius: 11, border: 'none', background: EM, color: '#042619', fontSize: 14, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>{isLast ? 'חזרה לסיור ←' : 'הבא ←'}</button>
              <button onClick={finish} aria-label="יציאה וחזרה לסיור" title="חזרה לסיור" style={{ minWidth: 42, height: 42, borderRadius: 11, border: '1px solid rgba(255,255,255,.14)', background: 'transparent', color: '#9fb4ab', fontSize: 16, cursor: 'pointer' }}>✕</button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function CommunityTourOverlay() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
