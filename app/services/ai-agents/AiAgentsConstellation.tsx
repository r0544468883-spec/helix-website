'use client';

import { useState } from 'react';
import ConstellationCanvas from '../../components/ConstellationCanvas';
import { EmojiIcon } from '@/lib/emoji-icon';

const tools = [
  { name: 'CRM', sub: 'כרטיס לקוח', icon: '🧡', x: 30, y: 10 },
  { name: 'וואטסאפ', sub: 'ערוץ #1', icon: '💬', x: 62, y: 9 },
  { name: 'מייל', sub: 'תיבה נכנסת', icon: '📧', x: 15, y: 20 },
  { name: 'מסד נתונים', sub: 'מקור אמת', icon: '🗄', x: 82, y: 18 },
  { name: 'יומן', sub: 'תיאום פגישות', icon: '📅', x: 46, y: 24 },
  { name: 'סוכן מכירות', sub: 'מעקב לידים', icon: '🎯', x: 22, y: 36 },
  { name: 'סוכן שירות', sub: '24/7', icon: '🤝', x: 55, y: 38 },
  { name: 'סוכן בק-אופיס', sub: 'משימות חוזרות', icon: '⚙️', x: 83, y: 40 },
  { name: 'אורקסטרטור', sub: 'מנצח על הצוות', icon: '🧠', x: 12, y: 52 },
  { name: 'מבקר', sub: 'פוסל לפני פלט', icon: '🛡', x: 40, y: 54 },
  { name: 'Human-in-the-loop', sub: 'אישור אנושי', icon: '🙋', x: 68, y: 53 },
  { name: 'Guardrails', sub: 'גבולות גזרה', icon: '🚧', x: 88, y: 58 },
  { name: 'API', sub: 'חיבור למערכות', icon: '🔌', x: 24, y: 68 },
  { name: 'דשבורד ניטור', sub: 'רואים הכל', icon: '📊', x: 52, y: 70 },
  { name: 'Audit trail', sub: 'תיעוד מלא', icon: '📝', x: 78, y: 72 },
  { name: 'מנוע LLM', sub: 'Claude ועוד', icon: '✦', x: 36, y: 82 },
  { name: 'MCP', sub: 'כלים לסוכן', icon: '🔧', x: 64, y: 83 },
];

export default function AiAgentsConstellation() {
  const [active, setActive] = useState<string | null>(null);

  return (
    <section className="constellation-section">
      <div className="container">
        <h2 className="constellation-title">מה מרכיב אייג\'נט שעובד</h2>
        <p className="constellation-subtitle">אייג\'נט אמיתי הוא לא פרומפט אחד, זו מערכת שלמה של כלים, חיבורים ובקרות. הנה המפה.</p>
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
