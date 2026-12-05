'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Check, Loader2, Printer } from 'lucide-react';
import { crmAddDealItem, crmDeleteDealItem } from '@/app/crm-actions';

export type DealItem = { id: string; name: string; qty: number; unit_price: number };

export default function CrmDealItems({
  locale, dealId, items: initial, currency, readOnly,
}: {
  locale: string; dealId: string; items: DealItem[]; currency: string; readOnly: boolean;
}) {
  const router = useRouter();
  const he = locale !== 'en';
  const [items, setItems] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [pending, start] = useTransition();

  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₪';
  const money = (n: number) => `${sym}${Math.round(n).toLocaleString('he-IL')}`;
  const total = items.reduce((s, i) => s + Number(i.qty) * Number(i.unit_price), 0);

  function add() {
    const n = name.trim(); if (!n) return;
    start(async () => {
      const r = await crmAddDealItem({ locale, dealId, name: n, qty: Number(qty) || 1, unitPrice: Number(price) || 0 });
      setName(''); setQty('1'); setPrice(''); setAdding(false);
      if (r.ok) router.refresh();
    });
  }
  function remove(id: string) {
    setItems((x) => x.filter((i) => i.id !== id));
    start(async () => { await crmDeleteDealItem({ locale, id, dealId }); router.refresh(); });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3 print:hidden">
        <h2 className="font-display text-[15px] font-extrabold">{he ? 'הצעת מחיר' : 'Quote'}</h2>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-secondary hover:text-ink">
          <Printer size={14} /> {he ? 'הדפסה / PDF' : 'Print / PDF'}
        </button>
      </div>

      <div className="border border-border rounded-xl overflow-hidden">
        <div className="hidden sm:grid grid-cols-[1fr_60px_90px_90px_32px] gap-2 px-3.5 py-2 bg-muted/50 text-[12px] font-semibold text-ink-muted">
          <span>{he ? 'פריט' : 'Item'}</span><span className="text-center">{he ? 'כמות' : 'Qty'}</span><span className="text-end">{he ? 'מחיר' : 'Price'}</span><span className="text-end">{he ? 'סה״כ' : 'Total'}</span><span />
        </div>
        {items.length === 0 && <p className="text-[13px] text-ink-muted px-3.5 py-4">{he ? 'אין פריטים.' : 'No items.'}</p>}
        {items.map((it) => (
          <div key={it.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_60px_90px_90px_32px] gap-2 px-3.5 py-2.5 border-t border-border items-center text-[13.5px]">
            <span className="font-medium" dir="auto">{it.name}</span>
            <span className="hidden sm:block text-center tabular-nums">{it.qty}</span>
            <span className="hidden sm:block text-end tabular-nums">{money(it.unit_price)}</span>
            <span className="text-end font-semibold tabular-nums whitespace-nowrap">{money(it.qty * it.unit_price)}</span>
            {!readOnly ? (
              <button onClick={() => remove(it.id)} className="text-ink-muted hover:text-red-500 justify-self-end print:hidden" aria-label={he ? 'מחיקה' : 'Delete'}><Trash2 size={14} /></button>
            ) : <span />}
          </div>
        ))}
        <div className="grid grid-cols-[1fr_auto] gap-2 px-3.5 py-3 border-t-2 border-border items-center bg-brand/5">
          <span className="font-extrabold text-[14px]">{he ? 'סה״כ' : 'Total'}</span>
          <span className="font-extrabold text-[16px] text-brand-ink tabular-nums">{money(total)}</span>
        </div>
      </div>

      {!readOnly && (adding ? (
        <div className="mt-2.5 flex flex-col sm:flex-row gap-2 print:hidden">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={he ? 'שם הפריט' : 'Item name'} dir="auto" className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-[13.5px]" />
          <input value={qty} onChange={(e) => setQty(e.target.value)} placeholder={he ? 'כמות' : 'Qty'} inputMode="numeric" dir="ltr" className="sm:w-16 rounded-lg border border-border bg-bg px-3 py-2 text-[13.5px]" />
          <input value={price} onChange={(e) => setPrice(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder={he ? 'מחיר' : 'Price'} inputMode="numeric" dir="ltr" className="sm:w-24 rounded-lg border border-border bg-bg px-3 py-2 text-[13.5px]" />
          <button onClick={add} disabled={pending || !name.trim()} className="rounded-lg bg-brand text-white px-3 py-2 text-[13.5px] font-semibold disabled:opacity-50">{pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}</button>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-ink print:hidden"><Plus size={15} /> {he ? 'הוספת פריט' : 'Add item'}</button>
      ))}
    </div>
  );
}
