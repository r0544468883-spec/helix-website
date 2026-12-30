'use client';

import { useState } from 'react';
import ConstellationCanvas from '../../components/ConstellationCanvas';
import { EmojiIcon } from '@/lib/emoji-icon';

const tools = [
  { name: 'ChatGPT', sub: 'OpenAI', icon: '✦', x: 30, y: 10 },
  { name: 'Claude', sub: 'Anthropic', icon: '◈', x: 62, y: 9 },
  { name: 'Microsoft Copilot', sub: 'M365', icon: '🟦', x: 15, y: 20 },
  { name: 'Gemini', sub: 'Google', icon: '✶', x: 82, y: 18 },
  { name: 'Perplexity', sub: 'חיפוש AI', icon: '🔮', x: 46, y: 24 },
  { name: 'הרצאות', sub: 'ידע וחיבור', icon: '🎤', x: 22, y: 36 },
  { name: 'סדנאות', sub: 'ידיים על המקלדת', icon: '🧑‍🏫', x: 55, y: 38 },
  { name: 'פלייבוקים', sub: 'מתכונים מוכנים', icon: '📒', x: 83, y: 40 },
  { name: 'פרומפטים', sub: 'ספריית פרומפטים', icon: '💬', x: 12, y: 52 },
  { name: 'Champions', sub: 'מובילים פנימיים', icon: '🙋', x: 40, y: 54 },
  { name: 'נהלי עבודה', sub: 'SOP', icon: '📋', x: 68, y: 53 },
  { name: 'מדידת אימוץ', sub: 'כמה באמת משתמשים', icon: '📊', x: 88, y: 58 },
  { name: 'מיפוי הזדמנויות', sub: 'איפה AI משתלם', icon: '🗺', x: 24, y: 68 },
  { name: 'רולאאוט', sub: 'הטמעת כלים', icon: '🚀', x: 52, y: 70 },
  { name: 'אבטחת מידע', sub: 'שימוש בטוח', icon: '🛡', x: 78, y: 72 },
  { name: 'שיווק ו-AI', sub: 'תוכן, קמפיינים', icon: '📈', x: 36, y: 82 },
  { name: 'ליווי', sub: 'רענון שוטף', icon: '🔄', x: 64, y: 83 },
];

export default function AiAdoptionConstellation() {
  const [active, setActive] = useState<string | null>(null);

  return (
    <section className="constellation-section">
      <div className="container">
        <h2 className="constellation-title">מה נכנס להכשרה</h2>
        <p className="constellation-subtitle">אימוץ AI זה לא הרצאה אחת, זו מערכת שלמה של כלים, פלייבוקים ואנשים. הנה המפה.</p>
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
