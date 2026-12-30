'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import {
  Bot, Activity, FileText, Megaphone, BookOpen, Mail, Filter, Gem, Target, Calculator,
  ArrowRight, ArrowLeft, X, Check, type LucideIcon,
} from 'lucide-react';

// Cross-site leg of the community's guided tour. The community (27 steps) hands
// off here with ?helixtour=<idx>&ret=&back=&base=&total= and we continue the SAME
// numbering (e.g. "28 / 37"), with the identical personal-area look, spotlighting
// each tool's own card. Renders nothing without the param.

type T = { path: string; title: string; desc: string; bullets: string[]; icon: LucideIcon };
const TOOLS: T[] = [
  { path: '/ai-checker', title: 'בדיקת נראות ב-AI (GEO)', icon: Bot,
    desc: 'בודק איך העסק שלכם מופיע בתשובות של ChatGPT, Gemini ו-Perplexity, ומשווה אתכם למתחרים.',
    bullets: ['ציון נראות ב-AI', 'מה חסר כדי שימליצו עליכם', 'השוואה למתחרים'] },
  { path: '/free-tools/ai-context', title: 'אבחון AI לעסק', icon: Activity,
    desc: 'שאלון קצר שמחזיר ציון בשלות AI לעסק, שלוש הזדמנויות ממוקדות ותוכנית יישום ל-90 יום.',
    bullets: ['ציון בשלות', 'שלוש הזדמנויות', 'תוכנית 90 יום'] },
  { path: '/free-tools/content', title: 'בדיקת תוכן', icon: FileText,
    desc: 'מנתח פוסטים מנצחים בתחום שלכם ובונה רעיונות ומסגרת לתוכן חדש שעובד.',
    bullets: ['ניתוח פוסטים מנצחים', 'רעיונות לתוכן', 'מסגרת כתיבה'] },
  { path: '/free-tools/ads-scan', title: 'בדיקת בזבוז בפרסום', icon: Megaphone,
    desc: 'בודק את חשבונות המודעות ומראה כמה כסף הולך לפח ואיפה כדאי לחתוך.',
    bullets: ['איתור בזבוז', 'המלצות חיתוך', 'חיסכון חודשי משוער'] },
  { path: '/free-tools/sales', title: 'פלייבוק מכירות', icon: BookOpen,
    desc: 'בונה פלייבוק מכירות שלם: הגדרת לקוח אידאלי, משפך, ותסריט שיחה מילה-במילה.',
    bullets: ['ICP מדויק', 'משפך מכירה', 'תסריט שיחה'] },
  { path: '/free-tools/cold-email-optimizer', title: 'בדיקת מייל קר', icon: Mail,
    desc: 'מדביקים מייל קר, מקבלים ציון, רשימת תיקונים וגרסה חדשה שמוכנה לשליחה.',
    bullets: ['ציון למייל', 'תיקונים ממוקדים', 'גרסה משופרת'] },
  { path: '/free-tools/icp-list-filter', title: 'סינון לידים מול ICP', icon: Filter,
    desc: 'מדביקים רשימת לידים ומקבלים סיווג התאמה ל-ICP לכל שורה, כדי לפנות קודם לחמים.',
    bullets: ['סיווג לכל ליד', 'דירוג התאמה', 'פוקוס על החמים'] },
  { path: '/free-tools/differentiation', title: 'בדיקת בידול עסקי', icon: Gem,
    desc: 'ניתוח אסטרטגי שמגלה במה אתם באמת שונים מהמתחרים ולמה זה משנה ללקוח.',
    bullets: ['נקודות הבידול', 'למה זה חשוב ללקוח', 'ניסוח המסר'] },
  { path: '/free-tools/gtm-intelligence', title: 'מודיעין GTM', icon: Target,
    desc: 'בונה תמונת שוק שלמה: לקוח אידאלי, מודל TAM, ו-battlecard מול כל מתחרה.',
    bullets: ['ICP + TAM', 'מפת מתחרים', 'battlecard'] },
  { path: '/tools/roi-calculator', title: 'מחשבון ROI', icon: Calculator,
    desc: 'מזינים נתוני עסק ורואים מתי מנוי HELIX מחזיר את עצמו, בשקלים.',
    bullets: ['חישוב החזר', 'נקודת איזון', 'תרחישים'] },
];

const PAD = 8;
type Rect = { top: number; left: number; width: number; height: number };

function Inner() {
  const sp = useSearchParams();
  const raw = sp.get('helixtour');
  const ret = sp.get('ret') || '';
  const back = sp.get('back') || '';
  const base = parseInt(sp.get('base') || '0', 10) || 0;
  const total = parseInt(sp.get('total') || '', 10) || TOOLS.length;

  const [mounted, setMounted] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [found, setFound] = useState(false);
  const [tip, setTip] = useState<{ top: number; left: number; place: 'top' | 'bottom' }>({ top: 0, left: 0, place: 'bottom' });
  const scrolledRef = useRef(false);

  useEffect(() => { setMounted(true); }, []);

  const active = raw !== null;
  const idx = active ? Math.min(Math.max(parseInt(raw as string, 10) || 0, 0), TOOLS.length - 1) : 0;

  useEffect(() => {
    if (!active || !mounted) return;
    scrolledRef.current = false;
    let rafId = 0;
    let missing = 0;
    let committed = false;
    const last = { top: 0, left: 0, width: 0, height: 0 };

    const tick = () => {
      // Stable tool-container selectors used across the HELIX free tools, so the
      // spotlight hugs the tool card itself (not the heading) and does not drift.
      const el = document.querySelector('[data-tour="tool"]')
        || document.querySelector('.ctx-tool')
        || document.querySelector('.geo-tool')
        || document.querySelector('.roi-calc')
        || document.querySelector('.ctx-fields')
        || document.querySelector('main form')
        || document.querySelector('#main-content')
        || document.querySelector('main');
      if (!el) {
        if (++missing > 50) setFound(false);
        rafId = requestAnimationFrame(tick);
        return;
      }
      missing = 0;
      if (!scrolledRef.current) {
        scrolledRef.current = true;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const r = el.getBoundingClientRect();
      setFound(true);
      const moved = !committed ||
        Math.abs(r.top - last.top) > 0.5 || Math.abs(r.left - last.left) > 0.5 ||
        Math.abs(r.width - last.width) > 0.5 || Math.abs(r.height - last.height) > 0.5;
      if (moved) {
        committed = true;
        last.top = r.top; last.left = r.left; last.width = r.width; last.height = r.height;
        setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });

        const tipW = Math.min(360, window.innerWidth - 24);
        const tipH = Math.min(360, window.innerHeight * 0.75);
        const pad = window.innerWidth < 768 ? 10 : 16;
        let place: 'top' | 'bottom' = 'bottom';
        let top: number;
        if (window.innerHeight - r.bottom > tipH + pad) { place = 'bottom'; top = r.bottom + pad; }
        else if (r.top > tipH + pad) { place = 'top'; top = r.top - tipH - pad; }
        else { place = 'bottom'; top = Math.max(pad, (window.innerHeight - tipH) / 2); }
        top = Math.max(pad, Math.min(top, window.innerHeight - tipH - pad));
        let left = r.left + r.width / 2 - tipW / 2;
        left = Math.max(pad, Math.min(left, window.innerWidth - tipW - pad));
        setTip({ top, left, place });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, mounted, idx]);

  if (!active || !mounted) return null;

  const t = TOOLS[idx];
  const Icon = t.icon;
  const isLast = idx === TOOLS.length - 1;
  const isFirst = idx === 0;
  const disp = base + idx + 1;
  const tipW = Math.min(360, window.innerWidth - 24);

  const goTool = (i: number) => { window.location.href = `${TOOLS[i].path}?helixtour=${i}&ret=${encodeURIComponent(ret)}&back=${encodeURIComponent(back)}&base=${base}&total=${total}`; };
  const finish = () => { window.location.href = ret || '/'; };
  const next = () => (isLast ? finish() : goTool(idx + 1));
  const prev = () => (idx > 0 ? goTool(idx - 1) : (back ? (window.location.href = back) : finish()));

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`מדריך: ${t.title}`} dir="rtl">
      <style>{`@keyframes helixTourPulse{0%,100%{box-shadow:0 0 0 1px rgba(1,3,10,.9),0 0 0 3px rgba(35,206,134,.40),0 0 26px 4px rgba(35,206,134,.45),inset 0 0 22px rgba(35,206,134,.14)}50%{box-shadow:0 0 0 1px rgba(1,3,10,.9),0 0 0 3px rgba(35,206,134,.55),0 0 48px 10px rgba(35,206,134,.72),inset 0 0 26px rgba(35,206,134,.22)}}`}</style>

      <svg style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 2147483000, pointerEvents: 'none' }} aria-hidden="true" focusable="false">
        <defs>
          <mask id="helix-ext-tour-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {rect && found && <rect x={rect.left} y={rect.top} width={rect.width} height={rect.height} rx="14" fill="black" />}
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" fill="rgba(1,3,10,0.9)" mask="url(#helix-ext-tour-mask)" />
      </svg>

      {rect && found && (
        <div style={{ position: 'fixed', zIndex: 2147483001, top: rect.top, left: rect.left, width: rect.width, height: rect.height, borderRadius: 14, pointerEvents: 'none', border: '2.5px solid #23ce86', animation: 'helixTourPulse 2.2s ease-in-out infinite' }} aria-hidden="true" />
      )}

      <div
        style={{
          position: 'fixed', zIndex: 2147483002, top: tip.top, left: tip.left, width: tipW,
          background: '#0b1838', border: '1px solid rgba(35,206,134,.35)', borderRadius: 16,
          boxShadow: '0 24px 60px rgba(0,0,0,.6)', overflow: 'hidden',
        }}
      >
        <div style={{ height: 4, background: 'linear-gradient(90deg, #23ce86, #e0a62e, #23ce86)' }} />
        <div style={{ padding: '18px 18px 16px', position: 'relative', maxHeight: 'min(82dvh, 600px)', overflowY: 'auto' }}>
          <button onClick={finish} aria-label="חזרה לסיור" style={{ position: 'absolute', top: 10, insetInlineStart: 10, width: 36, height: 36, display: 'grid', placeItems: 'center', borderRadius: 999, border: 'none', background: 'transparent', color: '#8ea2c9', cursor: 'pointer' }}>
            <X size={18} />
          </button>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#23ce86', background: 'rgba(35,206,134,.12)', border: '1px solid rgba(35,206,134,.25)', padding: '3px 11px', borderRadius: 999 }}>כלים חינמיים של HELIX</span>
          </div>

          <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,.1)', overflow: 'hidden', marginBottom: 14 }} aria-hidden="true">
            <div style={{ height: '100%', width: `${(disp / total) * 100}%`, background: 'linear-gradient(90deg, #23ce86, #e0a62e)', borderRadius: 999, transition: 'width .3s' }} />
          </div>

          <div style={{ display: 'grid', placeItems: 'center', gap: 10, marginBottom: 12 }}>
            <span style={{ width: 48, height: 48, borderRadius: 14, display: 'grid', placeItems: 'center', background: 'rgba(35,206,134,.16)', color: '#23ce86' }}><Icon size={24} /></span>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#eaf0ff', textAlign: 'center' }}>{t.title}</h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#c2cfe8', textAlign: 'center' }}>{t.desc}</p>
          </div>

          <div style={{ marginBottom: 14, padding: '11px 13px', borderRadius: 12, background: 'rgba(35,206,134,.06)', border: '1px solid rgba(35,206,134,.16)' }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#23ce86', marginBottom: 7 }}>מה מקבלים</div>
            <ul style={{ margin: 0, paddingInlineStart: 18, display: 'grid', gap: 5 }}>
              {t.bullets.map((b, i) => (<li key={i} style={{ fontSize: 13, lineHeight: 1.5, color: '#c2cfe8' }}>{b}</li>))}
            </ul>
            <p style={{ margin: '9px 0 0', fontSize: 12.5, color: '#8ea2c9', lineHeight: 1.5 }}>התנסו בכלי המודגש, וכשתרצו המשיכו בסיור.</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <button onClick={prev} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', minHeight: 44, borderRadius: 12, border: '1px solid rgba(255,255,255,.14)', background: 'transparent', color: '#eaf0ff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
              <ArrowRight size={16} /> {isFirst ? 'חזרה' : 'הקודם'}
            </button>
            <span style={{ fontSize: 12.5, color: '#8ea2c9', fontWeight: 600 }}>{disp} / {total}</span>
            <button onClick={next} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 14px', minHeight: 44, minWidth: 104, borderRadius: 12, border: 'none', background: '#23ce86', color: '#042619', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>
              {isLast ? (<><Check size={16} /> חזרה לסיור</>) : (<>הבא <ArrowLeft size={16} /></>)}
            </button>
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
