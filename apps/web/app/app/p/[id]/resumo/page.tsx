import Link from 'next/link';
import { kindOf, localDate } from '@zelare/domain';
import { daysAgo, records, text } from '@/lib/care';
import { dayLong, dt, hm } from '@/lib/format';
import { openChart } from '@/lib/server';
import { Empty, Section } from '@/ui/bits';
export const metadata = { title: 'Resumo da família' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dias?: string }> }) {
  const { id } = await params, d = Number((await searchParams).dias), dias = [1, 7, 30].includes(d) ? d : 7;
  const { p, data } = await openChart(id, 'family.read', 'resumo', async (q, p) => (await records(q, p.id, daysAgo(dias), new Date(Date.now() + 6e5))).filter((r) => r.shared));
  const by = Map.groupBy(data, (r) => localDate(p.tz, r.occurred_at)), last = data[0];
  return <><Section title={last ? `Última notícia: ${dt(last.occurred_at, p.tz)}` : 'Ainda sem notícias'} side={<div className="flex gap-1.5">{[1, 7, 30].map((x) => <Link key={x} prefetch={false} className="chip text-sm" aria-current={x === dias || undefined} href={`?dias=${x}`}>{x === 1 ? '24 horas' : `${x} dias`}</Link>)}</div>}>{last ? <p className="text-lg">{kindOf(last.kind).label}: {text(last)}</p> : <Empty>A equipe ainda não compartilhou registros neste período.</Empty>}<p className="hint mt-3">Aqui aparece o que a equipe marcou para a família. Para informações de saúde, fale com o profissional responsável.</p></Section>
    {[...by].map(([d, rs]) => <Section key={d} title={dayLong(d + 'T12:00Z', p.tz).replace(/^./, (c) => c.toUpperCase())}><ul className="rows">{rs.map((r) => <li key={r.id} className="grid gap-1 py-3 sm:grid-cols-[4rem_1fr]"><b className="tabular-nums">{hm(r.occurred_at, p.tz)}</b><span><b>{kindOf(r.kind).label}</b><br />{text(r)}<span className="muted block text-sm">{r.author}</span></span></li>)}</ul></Section>)}</>;
}
