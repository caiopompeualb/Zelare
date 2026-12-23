import Link from 'next/link';
import { deliver, receive } from '@/lib/actions';
import { buildHandoff, daysAgo, type Handoff } from '@/lib/care';
import { dt } from '@/lib/format';
import { openChart } from '@/lib/server';
import { Empty, Open, Section } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Passagem de plantão' };
const H = [6, 8, 12, 24];
const L = ({ t, i, none }: { t: string; i: string[]; none?: string }) => i.length || none ? <div><h3 className="h3 mb-1">{t}</h3>{i.length ? <ul className="ml-5 list-disc">{i.map((x, n) => <li key={n}>{x}</li>)}</ul> : <p className="muted">{none}</p>}</div> : null;
const View = ({ c }: { c: Handoff }) => <div className="grid gap-4"><L t="Intercorrências" i={c.incidents.map((r) => `${r.at}. ${r.text} (${r.author})`)} none="Nenhuma registrada no período." /><L t="Sem registro no período" i={c.missing} /><L t="Não realizado" i={c.notDone} /><L t="Pendências abertas" i={c.pendings} /><L t="Próximas horas" i={c.next} /><L t="Registros do caderno" i={c.records.map((r) => `${r.at}. ${r.kind}: ${r.text} (${r.author})`)} none="Nenhum registro no período." /><L t="Realizado" i={c.done} />{c.noRecord.length > 0 && <p className="hint">Sem anotação no período: {c.noRecord.join(', ').toLowerCase()}. Isso não quer dizer que estava normal.</p>}</div>;
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ h?: string }> }) {
  const { id } = await params, h = H.includes(Number((await searchParams).h)) ? Number((await searchParams).h) : 12;
  const { p, data } = await openChart(id, 'handoff.read', 'plantao', async (q, p, me) => ({ me, now: p.perms.has('handoff.write') ? await buildHandoff(q, p, daysAgo(h / 24), new Date()) : null, list: await q("select h.*, coalesce(a.name,'Equipe') giver, b.name taker from handoffs h left join users a on a.id=h.from_user left join users b on b.id=h.received_by where patient_id=$1 order by created_at desc limit 20", [p.id]) }));
  const wait = data.list.filter((x) => !x.received_at), done = data.list.filter((x) => x.received_at);
  const item = (x: any) => <li key={x.id} className="grid gap-3 py-4"><p><b>{x.giver}</b> entregou em {dt(x.created_at, p.tz)}, período de {dt(x.period_start, p.tz)} a {dt(x.period_end, p.tz)}.<br />{x.received_at ? <span className="muted">{x.taker ?? 'Equipe'} confirmou o recebimento em {dt(x.received_at, p.tz)}.</span> : <span className="tag tag-a">Aguardando recebimento</span>}</p>{x.note && <p className="rounded-xl bg-bruma p-3">{x.note}</p>}<Open label="Ver resumo"><View c={x.content} /></Open>{!x.received_at && p.perms.has('handoff.write') && x.from_user !== data.me.id && <Form action={receive} label="Li e recebo o plantão" hidden={{ p: id, id: x.id }} />}</li>;
  return <>{wait.length > 0 && <Section title="Para receber"><ul className="rows">{wait.map(item)}</ul></Section>}
    {data.now && <Section title="Entregar o plantão" side={<div className="flex gap-1.5">{H.map((x) => <Link key={x} prefetch={false} className="chip text-sm" aria-current={x === h || undefined} href={`?h=${x}`}>{x} h</Link>)}</div>}><p className="hint mb-4">Resumo de {p.name} montado só com o que foi registrado. Ele é gerado de novo no momento da entrega.</p><View c={data.now} /><div className="mt-6 border-t border-linha pt-5"><Form action={deliver} label="Entregar plantão" hidden={{ p: id, horas: String(h) }}><label className="field">Recado para quem assume<textarea name="nota" maxLength={2000} /></label><label className="check"><input type="checkbox" name="conferi" /><span>Conferi o resumo e ele corresponde ao que aconteceu</span></label></Form></div></Section>}
    <Section title="Anteriores">{done.length ? <ul className="rows">{done.map(item)}</ul> : <Empty>Nenhuma passagem concluída.</Empty>}</Section></>;
}
