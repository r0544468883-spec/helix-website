'use client';

import { RefreshCcw } from 'lucide-react';

// Segment error boundary: a failed server query shows a friendly retry card
// instead of Next's default error screen. Hebrew-first (the CRM's audience).
export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-[560px] mx-auto px-5 pt-24 pb-16 text-center">
      <h1 className="font-display text-[22px] font-extrabold mb-2">משהו השתבש</h1>
      <p className="text-ink-secondary text-[14.5px] mb-6">לא הצלחנו לטעון את המסך. זה כמעט תמיד זמני.</p>
      <button
        type="button"
        onClick={() => reset()}
        className="inline-flex items-center gap-2 rounded-xl bg-brand text-on-brand px-5 py-2.5 text-[14px] font-bold hover:opacity-90 transition"
      >
        <RefreshCcw size={15} /> לנסות שוב
      </button>
    </div>
  );
}
