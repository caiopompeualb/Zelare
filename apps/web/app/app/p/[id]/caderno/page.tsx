import Link from 'next/link';
import { KINDS, kindOf, localDate, localTime } from '@zelare/domain';
import { daysAgo, record, records, text, type Rec } from '@/lib/care';
import { dayLong, dt, hm } from '@/lib/format';
import { openChart } from '@/lib/server';
import { Empty, Section } from '@/ui/bits';
import { Dictation, RecordForm } from '@/ui/record';
export const metadata = { title: 'Caderno' };
const DAYS = [1, 7, 30, 90];
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tipo?: string; dias?: string; ver?: string; corrigir?: string; tarefa?: string; hora?: string }> }) {
  const { id } = await params, sp = await searchParams, dias = DAYS.includes(Number(sp.dias)) ? Number(sp.dias) : 7, ver = sp.ver && sp.ver in KINDS ? sp.ver : undefined;
  const { p, data } = await openChart(id, 'record.read', 'caderno', async (q, p, me) => ({ me, recs: await records(q, p.id, daysAgo(dias), new Date(Date.now() + 6e5), { kind: ver, withReplaced: true }), fix: sp.corrigir && /^[0-9a-f-]{36}$/.test(sp.corrigir) ? await record(q, sp.corrigir) : undefined, relato: (await q("select enabled from feature_flags where key='relato_estruturado'"))[0]?.enabled }));
  const w = p.perms.has('record.write'), base = `/app/p/${id}/caderno`, byDay = Map.groupBy(data.recs, (r) => localDate(p.tz, r.occurred_at)), old = new Map(data.recs.map((r) => [r.id, r]));
  const fix = data.fix && !data.fix.replaced && w ? data.fix : undefined, qs = (o: object) => `${base}?${new URLSearchParams({ dias: String(dias), ...(ver ? { ver } : {}), ...o } as any)}`;
  const item = (r: Rec) => <li key={r.id} className={`grid gap-1 py-3 sm:grid-cols-[4rem_1fr_auto] ${r.kind === 'intercorrencia' ? 'text-alerta' : ''}`}><b className="tabular-nums">{hm(r.occurred_at, p.tz)}</b><div><b>{kindOf(r.kind).label}</b><br />{text(r)}<span className="muted block text-sm">{r.author}{r.source === 'relato' && ', por relato conferido'}{+r.created_at - +r.occurred_at > 9e5 && `, anotado em ${dt(r.created_at, p.tz)}`}{r.shared && ', visível para a família'}</span>{r.supersedes && <span className="muted block text-sm">Corrigido: {r.correction_reason}.{old.get(r.supersedes) && ` Antes: ${text(old.get(r.supersedes)!)}`}</span>}</div>{w && <Link prefetch={false} className="link no-print self-start py-1 text-sm" href={qs({ corrigir: r.id })}>Corrigir</Link>}</li>;
  if (fix) return <Section title={`Corrigir: ${kindOf(fix.kind).label}`}><p className="muted mb-4">O registro original fica guardado no histórico, com seu nome e o motivo.</p><RecordForm p={id} initial={fix.kind} fix={{ id: fix.id, data: fix.data, note: fix.note, shared: fix.shared, when: `${localDate(p.tz, fix.occurred_at)}T${localTime(p.tz, fix.occurred_at)}` }} /><Link className="link mt-4 inline-block" href={base}>Cancelar</Link></Section>;
  return <>{w && <Section title="Novo registro"><RecordForm key={sp.tipo} p={id} initial={sp.tipo} task={sp.tarefa && sp.hora ? { id: sp.tarefa, time: sp.hora } : undefined} /></Section>}
    {w && data.relato && <Section title="Prefere contar?"><Dictation p={id} /></Section>}
    <Section title="Histórico"><div className="no-print mb-2 flex flex-wrap gap-2">{DAYS.map((d) => <Link key={d} prefetch={false} className="chip" aria-current={d === dias || undefined} href={qs({ dias: d })}>{d === 1 ? '24 horas' : `${d} dias`}</Link>)}</div>
      <form className="no-print mb-3 flex flex-wrap items-end gap-3"><input type="hidden" name="dias" value={dias} /><label className="field">Tipo<select name="ver" defaultValue={ver ?? ''}><option value="">Todos</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label><button className="btn btn-2">Filtrar</button></form>
      {data.recs.length ? [...byDay].map(([d, rs]) => <div key={d} className="mt-4"><h3 className="h3 first-letter:uppercase">{dayLong(d + 'T12:00Z', p.tz)}</h3><ul className="rows">{rs.filter((r) => !r.replaced).map(item)}</ul></div>) : <Empty>Nenhum registro neste período.</Empty>}</Section></>;
}
