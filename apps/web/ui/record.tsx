'use client';
import { KINDS, kindOf, structure, describe, type Draft, type Field } from '@zelare/domain';
import { useState } from 'react';
import { saveDrafts, saveRecord } from '@/lib/actions';
import { Form } from './form';
const Input = ({ f, v }: { f: Field; v?: any }) => f.type === 'choice'
  ? <fieldset className="grid gap-2"><legend className="mb-1.5 font-semibold">{f.label}</legend><div className="flex flex-wrap gap-2">{Object.entries(f.options!).map(([k, l]) => <label key={k} className="chip"><input type="radio" name={f.key} value={k} defaultChecked={v === k} />{l}</label>)}</div></fieldset>
  : <label className="field">{f.label}{f.unit ? ` (${f.unit})` : ''}<input name={f.key} inputMode="decimal" defaultValue={v ?? ''} autoComplete="off" /></label>;
export function RecordForm({ p, initial, fix, familyOk = true, task }: { p: string; initial?: string; task?: { id: string; time: string }; fix?: { id: string; data: Record<string, any>; note: string; when: string; shared: boolean }; familyOk?: boolean }) {
  const [kind, setKind] = useState(initial && initial in KINDS ? initial : ''), k = kindOf(kind);
  return <div className="grid gap-5">
    {!fix && !task && <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de registro">{Object.entries(KINDS).map(([key, x]) => <button type="button" key={key} className="chip" aria-current={kind === key || undefined} aria-pressed={kind === key} onClick={() => setKind(key)}>{x.label}</button>)}</div>}
    {kind && <Form key={kind} action={saveRecord} label={fix ? 'Salvar correção' : 'Salvar registro'} hidden={{ p, kind, ...(fix ? { supersedes: fix.id } : {}), ...(task ? { task: task.id, task_time: task.time } : {}) }}>
      {task && <p className="msg">{k.label} das {task.time}. Ao salvar, a atividade fica concluída.</p>}
      <div className={kind === 'sinais' ? 'grid grid-cols-2 gap-4 sm:grid-cols-3' : 'grid gap-4'}>{k.fields.map((f) => <Input key={f.key} f={f} v={fix?.data[f.key]} />)}</div>
      <label className="field">{k.noteRequired ? 'O que aconteceu' : 'Observação (opcional)'}<textarea name="note" defaultValue={fix?.note} /></label>
      <label className="field sm:max-w-xs">Quando<input type="datetime-local" name="quando" defaultValue={fix?.when} /><span className="hint">Deixe vazio se foi agora.</span></label>
      {familyOk && <label className="check"><input type="checkbox" name="shared" defaultChecked={fix ? fix.shared : k.family} /><span>Mostrar no resumo da família</span></label>}
      {fix && <label className="field">Por que está corrigindo<input name="motivo" required minLength={3} /></label>}
      {kind === 'intercorrencia' && <p className="msg msg-e">Em uma emergência, ligue 192 (SAMU) antes de registrar. O Zelare não aciona socorro.</p>}
    </Form>}
  </div>;
}
type Item = Draft & { id: string; use: boolean; shared: boolean };
/** Relato em texto. O microfone do próprio teclado do celular também funciona aqui; o Zelare não recebe o áudio. */
export function Dictation({ p, demo }: { p?: string; demo?: string }) {
  const [t, setT] = useState(demo ?? ''), init = demo ? structure(demo) : null, wrap = (d: Draft[]) => d.map((x, i) => ({ ...x, id: demo && !p ? String(i) : crypto.randomUUID?.() ?? '', use: true, shared: kindOf(x.kind).family }));
  const [r, setR] = useState<{ items: Item[]; left: string[] } | null>(init && { items: wrap(init.drafts), left: init.leftover });
  const go = () => { const x = structure(t); setR({ items: wrap(x.drafts), left: x.leftover }); }, sel = r?.items.filter((i) => i.use) ?? [];
  const upd = (i: number, c: Partial<Item>) => setR((x) => x && { ...x, items: x.items.map((y, j) => (j === i ? { ...y, ...c } : y)) });
  return <div className="grid gap-4">
    <label className="field">{p ? 'Conte como foi' : 'Escreva como você contaria para um colega'}<textarea value={t} onChange={(e) => { setT(e.target.value); setR(null); }} placeholder="Dormiu bem, aceitou metade do café, pressão 128 por 76 e caminhou com auxílio." maxLength={3000} />{p && <span className="hint">Você pode usar o microfone do teclado do celular. O Zelare recebe só o texto.</span>}</label>
    {!r && <button type="button" className="btn btn-2 justify-self-start" disabled={!t.trim()} onClick={go}>Separar em registros</button>}
    {r && <div className="grid gap-3" aria-live="polite">
      {r.items.length ? <ul className="rows">{r.items.map((i, n) => <li key={i.id + n} className="py-3"><label className="check !py-0">{p && <input type="checkbox" checked={i.use} onChange={(e) => upd(n, { use: e.target.checked })} />}<span><b className="text-verde">{kindOf(i.kind).label}</b><br />{describe(i.kind, i.data)}<span className="hint block">Você disse: “{i.source}”</span></span></label>{p && i.use && <label className="check ml-8 !py-1"><input type="checkbox" checked={i.shared} onChange={(e) => upd(n, { shared: e.target.checked })} /><span className="muted">Mostrar no resumo da família</span></label>}</li>)}</ul> : <p>Nenhuma informação foi reconhecida com segurança.</p>}
      {r.left.length > 0 && <div className="rounded-xl bg-alerta-f p-4 text-alerta"><b>Não entrou em nenhum registro:</b><ul className="ml-5 list-disc">{r.left.map((x, i) => <li key={i}>{x}</li>)}</ul>{p && <span className="text-sm">Registre pelo formulário, se for importante.</span>}</div>}
      {p && sel.length > 0 && <Form action={saveDrafts} label="Confirmar e salvar" hidden={{ p, drafts: JSON.stringify(sel) }} onDone={() => { setT(''); setR(null); }}><label className="field sm:max-w-xs">Quando<input type="datetime-local" name="quando" /><span className="hint">Deixe vazio se foi agora.</span></label><label className="check"><input type="checkbox" name="conferi" /><span>Conferi os registros acima. Eles correspondem ao que aconteceu.</span></label></Form>}
      {!p && <p className="hint">Exemplo com dados fictícios, processado no seu navegador. No produto, nada é salvo sem uma pessoa conferir.</p>}
    </div>}
  </div>;
}
