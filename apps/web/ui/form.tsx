'use client';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import type { State } from '@/lib/actions';
type Action = (s: State, f: FormData) => Promise<State>;
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (+c / 4)))).toString(16)));
/** Formulário padrão: mantém o que foi digitado quando há erro e evita envio duplicado. */
export function Form({ action, label, children, hidden = {}, className = 'grid gap-4', btn = 'btn', keep, onDone }: { action: Action; label: React.ReactNode; children?: React.ReactNode; hidden?: Record<string, string>; className?: string; btn?: string; keep?: boolean; onDone?: () => void }) {
  const [st, send, busy] = useActionState(action, {}), ref = useRef<HTMLFormElement>(null), cid = useRef(''), [copied, setCopied] = useState(false);
  useEffect(() => { if (st.ok) { cid.current = ''; if (!keep) ref.current?.reset(); onDone?.(); } }, [st.at]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form ref={ref} action={send} className={className} onSubmit={(e) => { e.preventDefault(); if (busy) return; const f = new FormData(e.currentTarget); f.set('client_id', (cid.current ||= uuid())); startTransition(() => send(f)); }}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <div aria-live="polite" className={st.error || st.ok || st.link ? 'grid gap-2' : 'hidden'}>
        {st.error && <p className="msg msg-e">{st.error}</p>}{st.ok && <p className="msg">{st.ok}</p>}
        {st.link?.startsWith('/convite/') && <div className="flex flex-wrap items-center gap-2"><code data-testid="convite" className="break-all rounded-lg bg-marfim p-2 text-sm">{(typeof location === 'undefined' ? '' : location.origin) + st.link}</code><button type="button" className="btn btn-2 btn-s" onClick={async () => { await navigator.clipboard.writeText(location.origin + st.link); setCopied(true); }}>{copied ? 'Copiado' : 'Copiar link'}</button></div>}
      </div>
      <button className={`${btn} justify-self-start`} disabled={busy}>{busy ? 'Salvando…' : label}</button>
    </form>);
}
