'use client';

import { useEffect, useState, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';

// Cross-site handoff for the community's guided tour. When a member clicks
// "open this tool" inside the community tour, they land here on helix.co.il with
// ?helixtour=1&ret=<community-return>&t=<title>&b=<body>. We show a shaded
// card explaining they're inside the tour, let them try the tool, and give an
// always-present "back to the tour" control. Renders nothing otherwise.

function Inner() {
  const sp = useSearchParams();
  const val = sp.get('helixtour');
  const on = val === '1' || val === 'mini';
  const ret = sp.get('ret') || '';
  const title = sp.get('t') || 'הכלי של HELIX';
  const body = sp.get('b') || '';

  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<'intro' | 'mini'>('intro');

  useEffect(() => { setMounted(true); }, []);
  // Follow the URL: a fresh arrival (?helixtour=1) shows the card; ?helixtour=mini
  // (set after "try it", or on refresh) shows only the chip.
  useEffect(() => { setMode(val === 'mini' ? 'mini' : 'intro'); }, [val, title]);

  if (!on || !mounted) return null;

  const EMERALD = '#10b981';
  const back = () => { if (ret) window.location.href = ret; };

  // Dismiss the shaded card but keep a small "back to tour" chip. Strip the
  // params so a refresh does not reopen the card.
  const tryIt = () => {
    try {
      const u = new URL(window.location.href);
      ['t', 'b'].forEach((k) => u.searchParams.delete(k));
      u.searchParams.set('helixtour', 'mini');
      window.history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
    } catch { /* ignore */ }
    setMode('mini');
  };

  if (mode === 'mini') {
    return createPortal(
      <button
        onClick={back}
        aria-label="חזרה לסיור הקהילה"
        style={{
          position: 'fixed', insetInlineStart: 16, bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
          zIndex: 2147483000, display: 'inline-flex', alignItems: 'center', gap: 8, height: 46, padding: '0 18px',
          borderRadius: 999, border: `1px solid ${EMERALD}`, background: '#0e1512', color: '#eafff6',
          fontSize: 14, fontWeight: 800, cursor: 'pointer', boxShadow: '0 12px 30px rgba(0,0,0,.5)',
        }}
        dir="rtl"
      >
        → חזרה לסיור
      </button>,
      document.body,
    );
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="סיור הקהילה" dir="rtl">
      <div style={{ position: 'fixed', inset: 0, zIndex: 2147483000, background: 'rgba(4,8,7,0.82)' }} />
      <div
        style={{
          position: 'fixed', insetInline: 0, bottom: 0, zIndex: 2147483001,
          display: 'flex', justifyContent: 'center', padding: '0 16px calc(22px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div
          style={{
            width: '100%', maxWidth: 440, background: '#121816', border: `1px solid ${EMERALD}55`,
            borderRadius: 18, boxShadow: '0 24px 60px rgba(0,0,0,.6)', overflow: 'hidden',
          }}
        >
          <div style={{ height: 4, background: `linear-gradient(90deg, ${EMERALD}, #e0a62e, ${EMERALD})` }} />
          <div style={{ padding: '18px 18px 16px' }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: EMERALD, background: `${EMERALD}1f`, border: `1px solid ${EMERALD}40`, padding: '3px 11px', borderRadius: 999 }}>
              אתם בתוך הסיור
            </span>
            <h3 style={{ margin: '12px 0 6px', fontSize: 19, fontWeight: 800, color: '#eafff6' }}>{title}</h3>
            {body && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#b8c9c2' }}>{body}</p>}
            <p style={{ margin: '10px 0 0', fontSize: 13, color: '#8ca69c' }}>התנסו בכלי כאן באתר HELIX, וכשתסיימו חזרו לסיור כדי להמשיך.</p>

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button
                onClick={tryIt}
                style={{ flex: 1, minHeight: 46, borderRadius: 12, border: `1px solid ${EMERALD}55`, background: 'transparent', color: '#eafff6', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
              >
                התנסו בכלי
              </button>
              <button
                onClick={back}
                style={{ flex: 1, minHeight: 46, borderRadius: 12, border: 'none', background: EMERALD, color: '#042619', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}
              >
                חזרה לסיור
              </button>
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
