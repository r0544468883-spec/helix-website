'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UUID_RE } from '@/lib/crm-drawer-data';
import type { DrawerContact } from '@/components/CrmContactDrawer';

/** What a list row already knows about a person: enough for the drawer's header. */
export type DrawerPreview = { full_name: string; status: string; role_title: string | null; company: string | null };

export type DrawerLoad =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready' }
  | { state: 'error'; kind: 'network' | 'timeout' | 'auth' };

type Ctx = {
  /** The contact named in the URL (?c=), when it is a well-formed id. */
  openId: string | null;
  preview: DrawerPreview | null;
  /** The last contents that arrived. May belong to a previous person while closing. */
  contact: DrawerContact | null;
  load: DrawerLoad;
  /** An edit was saved but reading the fresh contents failed. */
  stale: boolean;
  /** The URL named a contact this workspace does not have. */
  notFound: boolean;
  openContact: (id: string) => void;
  closeContact: () => void;
  /** Read the open contact again after an edit, keeping what is on screen meanwhile. */
  reload: () => void;
  /** After a failed load: try again, showing the loading state. */
  retry: () => void;
};

const DrawerCtx = createContext<Ctx | null>(null);

export function useCrmDrawer(): Ctx {
  const v = useContext(DrawerCtx);
  if (!v) throw new Error('useCrmDrawer outside CrmDrawerProvider');
  return v;
}

/** The same, for links that also render outside the CRM home: null there. */
export function useCrmDrawerOptional(): Ctx | null {
  return useContext(DrawerCtx);
}

const TIMEOUT_MS = 10_000;

type Outcome =
  | { kind: 'ok'; contact: DrawerContact }
  | { kind: 'not_found' }
  | { kind: 'auth' }
  | { kind: 'network' }
  | { kind: 'timeout' }
  | { kind: 'aborted' };

async function fetchContact(id: string, locale: string, outer: AbortSignal): Promise<Outcome> {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => { timedOut = true; ctrl.abort(); }, TIMEOUT_MS);
  const onOuter = () => ctrl.abort();
  outer.addEventListener('abort', onOuter);
  try {
    const res = await fetch(`/api/crm/contacts/${id}?locale=${encodeURIComponent(locale)}`, {
      signal: ctrl.signal,
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    if (res.status === 401) return { kind: 'auth' };
    if (res.status === 404 || res.status === 400) return { kind: 'not_found' };
    if (!res.ok) return { kind: 'network' };
    const body = (await res.json()) as { contact?: DrawerContact };
    return body.contact ? { kind: 'ok', contact: body.contact } : { kind: 'network' };
  } catch {
    if (outer.aborted) return { kind: 'aborted' };
    return timedOut ? { kind: 'timeout' } : { kind: 'network' };
  } finally {
    window.clearTimeout(timer);
    outer.removeEventListener('abort', onOuter);
  }
}

/** The CRM home URL with ?c set to `id`, or removed; every other parameter kept. */
function urlWith(id: string | null): string {
  const params = new URLSearchParams(window.location.search);
  if (id) params.set('c', id);
  else params.delete('c');
  const q = params.toString();
  return `${window.location.pathname}${q ? `?${q}` : ''}`;
}

/**
 * The contact drawer's state on the CRM home. The open person lives in the URL as
 * ?c=<id>, written with the browser's own history so opening and closing never ask
 * the server for the home page; the drawer's contents come from
 * /api/crm/contacts/:id. See DESIGN.md — Contact drawer.
 */
export default function CrmDrawerProvider({
  locale,
  previews,
  children,
}: {
  locale: string;
  /** The loaded list's people by id, for an instant header. */
  previews: Record<string, DrawerPreview>;
  children: React.ReactNode;
}) {
  const raw = useSearchParams().get('c');
  const openId = raw && UUID_RE.test(raw) ? raw : null;
  const [contact, setContact] = useState<DrawerContact | null>(null);
  const [load, setLoad] = useState<DrawerLoad>({ state: 'idle' });
  const [stale, setStale] = useState(false);
  const [notFound, setNotFound] = useState(false);
  // The id a reply must still match to be shown: a late reply for someone else is dropped.
  const current = useRef<string | null>(openId);
  current.current = openId;
  const loadCtrl = useRef<AbortController | null>(null);
  const reloadCtrl = useRef<AbortController | null>(null);

  const openContact = useCallback((id: string) => {
    setNotFound(false);
    if (current.current === id) return;
    window.history.pushState(null, '', urlWith(id));
  }, []);

  // replace, not push: closing should not leave an entry that reopens the drawer
  // when the user presses back.
  const closeContact = useCallback(() => {
    window.history.replaceState(null, '', urlWith(null));
  }, []);

  const settle = useCallback((id: string, out: Outcome, veiled: boolean) => {
    if (out.kind === 'aborted' || current.current !== id) return;
    if (out.kind === 'ok') {
      setContact(out.contact);
      setLoad({ state: 'ready' });
      setStale(false);
      return;
    }
    if (out.kind === 'not_found') {
      setNotFound(true);
      window.history.replaceState(null, '', urlWith(null));
      return;
    }
    // A failed refresh after an edit keeps the contents on screen and says so.
    if (!veiled) { setStale(true); return; }
    setLoad({ state: 'error', kind: out.kind });
  }, []);

  const start = useCallback((id: string) => {
    loadCtrl.current?.abort();
    reloadCtrl.current?.abort();
    const ctrl = new AbortController();
    loadCtrl.current = ctrl;
    setLoad({ state: 'loading' });
    setStale(false);
    void fetchContact(id, locale, ctrl.signal).then((out) => settle(id, out, true));
  }, [locale, settle]);

  // The URL is the source of truth: open, switch, back and forward all land here.
  useEffect(() => {
    if (raw && !openId) { setNotFound(true); return; }
    if (!openId) {
      loadCtrl.current?.abort();
      reloadCtrl.current?.abort();
      setLoad({ state: 'idle' });
      return;
    }
    setNotFound(false);
    setContact((c) => (c && c.id === openId ? c : null));
    start(openId);
  }, [raw, openId, start]);

  useEffect(() => () => { loadCtrl.current?.abort(); reloadCtrl.current?.abort(); }, []);

  const reload = useCallback(() => {
    const id = current.current;
    if (!id) return;
    reloadCtrl.current?.abort();
    const ctrl = new AbortController();
    reloadCtrl.current = ctrl;
    void fetchContact(id, locale, ctrl.signal).then((out) => settle(id, out, false));
  }, [locale, settle]);

  const retry = useCallback(() => {
    const id = current.current;
    if (id) start(id);
  }, [start]);

  const value = useMemo<Ctx>(() => ({
    openId,
    preview: openId ? previews[openId] ?? null : null,
    contact,
    load,
    stale,
    notFound,
    openContact,
    closeContact,
    reload,
    retry,
  }), [openId, previews, contact, load, stale, notFound, openContact, closeContact, reload, retry]);

  return <DrawerCtx.Provider value={value}>{children}</DrawerCtx.Provider>;
}

/** The "contact not found" line above the list, when the URL named someone missing. */
export function CrmDrawerNotFound({ text }: { text: string }) {
  const { notFound } = useCrmDrawer();
  if (!notFound) return null;
  return (
    <p role="status" className="text-ink-muted text-[13px] bg-surface border border-border rounded-xl px-4 py-3 mb-6">{text}</p>
  );
}

/**
 * A click the drawer may take over: the main button with no modifier. Cmd/Ctrl-click,
 * Shift-click and the middle button keep the link's real href, so a new tab still works.
 */
export function isPlainClick(e: React.MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;
}
