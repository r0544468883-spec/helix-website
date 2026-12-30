'use client';

import { useState } from 'react';
import ConstellationCanvas from '../../components/ConstellationCanvas';
import { EmojiIcon } from '@/lib/emoji-icon';

const tools = [
  { name: 'ChatGPT', sub: 'OpenAI', icon: '✦', x: 30, y: 10 },
  { name: 'Claude', sub: 'Anthropic', icon: '◈', x: 62, y: 9 },
  { name: 'Copilot', sub: 'Microsoft 365', icon: '🟦', x: 15, y: 20 },
  { name: 'Gemini', sub: 'Google', icon: '✶', x: 82, y: 18 },
  { name: 'Perplexity', sub: 'AI Search', icon: '🔮', x: 46, y: 24 },
  { name: 'מעגל ארגוני', sub: 'הכלי המוגן', icon: '🏢', x: 22, y: 36 },
  { name: 'מעגל רשת', sub: 'יוצא החוצה', icon: '🌐', x: 55, y: 38 },
  { name: 'מעגל חיצוני', sub: 'פתוח לכל', icon: '🚪', x: 83, y: 40 },
  { name: 'רמזור ירוק', sub: 'ציבורי', icon: '🟢', x: 12, y: 52 },
  { name: 'רמזור צהוב', sub: 'פנימי', icon: '🟡', x: 40, y: 54 },
  { name: 'רמזור אדום', sub: 'רגיש', icon: '🔴', x: 68, y: 53 },
  { name: 'התממה', sub: 'מורידים מזהים', icon: '🎭', x: 88, y: 58 },
  { name: 'תיקון 13', sub: 'הגנת הפרטיות', icon: '⚖️', x: 24, y: 68 },
  { name: 'מדיניות AI', sub: 'נוהל כתוב', icon: '📋', x: 52, y: 70 },
  { name: 'הרשאות', sub: 'RAG + Access', icon: '🔑', x: 78, y: 72 },
  { name: 'Shadow AI', sub: 'מתחת לרדאר', icon: '🕵', x: 36, y: 82 },
  { name: 'הדרכת עובדים', sub: 'סדנה', icon: '🎓', x: 64, y: 83 },
];

export default function AiSecurityConstellation() {
  const [active, setActive] = useState<string | null>(null);

  return (
    <section className="constellation-section">
      <div className="container">
        <h2 className="constellation-title">כל מה שנכנס לתמונה</h2>
        <p className="constellation-subtitle">אבטחת מידע ב-AI זה לא כלי אחד, זו שיטה שלמה של מנועים, מעגלים וכללים. הנה המפה.</p>
      </div>
      <div className="constellation-map">
        <ConstellationCanvas particleCount={50} connectionDistance={100} />
        {tools.map((tool) => (
          <div
            key={tool.name}
            className={`constellation-node ${active === tool.name ? 'constellation-active' : ''}`}
            style={{ left: `${tool.x}%`, top: `${tool.y}%` }}
            onMouseEnter={() => setActive(tool.name)}
            onMouseLeave={() => setActive(null)}
          >
            <div className="constellation-sparkle" />
            <div className="constellation-icon"><EmojiIcon e={tool.icon} /></div>
            <div className="constellation-label">
              <span className="constellation-name">{tool.name}</span>
              <span className="constellation-sub">{tool.sub}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
