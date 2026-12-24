import { Check } from 'lucide-react';
import Link from 'next/link';
import { localDate } from '@zelare/domain';
import { execute, voidExec } from '@/lib/actions';
import { day, type Due } from '@/lib/care';
import { dayLong, hm } from '@/lib/format';
import { openChart } from '@/lib/server';
import { firstSteps } from '@/lib/steps';
import { Empty, Open, Section } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Hoje' };
const SHOW = 4;
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { p, data } = await openChart(id, 'record.read', 'hoje', async (q, p, me) => ({ me, due: await day(q, p), pend: await q('select x.id,x.title,x.detail,b.name acker,x.acked_at from pendings x left join users b on b.id=x.acked_by where patient_id=$1 and closed_at is null order by x.acked_at nulls first, x.created_at limit 5', [p.id]) }));
  const stepsLeft = (await firstSteps(id))?.filter((x) => !x.done).length ?? 0, today = localDate(p.tz), total = data.due.length;
  const late = data.due.filter((d) => d.late && !d.exec), next = data.due.filter((d) => !d.late && !d.exec), done = data.due.filter((d) => d.exec), yes = done.filter((d) => d.exec!.status === 'feito').length, no = done.length - yes, cut = next.length > SHOW + 1 ? SHOW : next.length;
  const base = (d: Due) => ({ p: id, id: d.id, type: d.type, time: d.time, date: today });
  const todo = (d: Due) => { const med = d.type === 'remedio', num = d.kind === 'sinais', details = `/app/p/${id}/registrar?tipo=${d.kind}&tarefa=${d.id}&hora=${d.time}`; return <li key={d.key} className="grid grid-cols-[3.4rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3.5 sm:grid-cols-[4rem_minmax(0,1fr)_auto]"><b className="self-start tabular-nums text-verde sm:text-lg">{d.time}</b><div><b>{d.title}</b>{med && <span className="tag ml-2">Remédio</span>}{d.detail && <span className="muted block">{d.detail}</span>}{d.nursing && !d.allowed && <span className="muted block text-sm">Só a enfermagem registra.</span>}</div>
    {d.allowed && <div className="col-start-2 flex flex-wrap items-start gap-2 sm:col-start-3 sm:justify-end [&>details[open]]:basis-full">
      {num && <Link className="btn btn-s" prefetch={false} href={details}>Anotar medida</Link>}
      {!med && !num && <Form action={execute} label={<><Check size={18} aria-hidden />Feito</>} btn="btn btn-s" hidden={{ ...base(d), status: 'feito' }} />}
      <Open label={med ? 'Conferir e registrar' : 'Outra opção'}><div className="grid gap-5">
        {med && <><p><b>{p.name}</b><br />{d.title}{d.detail && `, ${d.detail}`}, {d.time}</p><Form action={execute} label="Confirmo que foi dado" hidden={{ ...base(d), status: 'feito' }} /></>}
        {d.kind && !num && <Link className="btn btn-2 justify-self-start" prefetch={false} href={details}>Concluir com detalhes</Link>}
        {num && <Form action={execute} label="Foi feito, sem anotar o valor" btn="btn btn-2" hidden={{ ...base(d), status: 'feito' }} />}
        <Form action={execute} label="Não foi feito" btn="btn btn-2" hidden={{ ...base(d), status: 'nao_feito' }}><label className="field">Motivo<input name="motivo" required minLength={3} placeholder="Recusou, estava dormindo…" /></label></Form></div></Open></div>}</li>; };
  const past = (d: Due) => <li key={d.key} className="grid grid-cols-[3.4rem_minmax(0,1fr)] gap-x-3 py-3 sm:grid-cols-[4rem_minmax(0,1fr)]"><span className="tabular-nums">{d.time}</span><div><b>{d.title}</b><span className="muted block text-[.95rem]">{d.exec!.status === 'feito' ? 'Feito' : `Não feito: ${d.exec!.reason}`}, {d.exec!.author} às {hm(d.exec!.done_at, p.tz)}</span>
    {(d.exec!.author_id === data.me.id || p.perms.has('plan.write')) && <Open label="Desfazer" className="mt-2"><div className="grid gap-5">{d.exec!.author_id === data.me.id && <Form action={voidExec} label="Foi toque por engano" btn="btn btn-s" hidden={{ p: id, id: d.exec!.id, motivo: 'Toque por engano' }} />}<Form action={voidExec} label="Anular por outro motivo" btn="btn btn-2 btn-s" hidden={{ p: id, id: d.exec!.id }}><label className="field">Motivo<input name="motivo" required minLength={3} /></label></Form></div></Open>}</div></li>;
  return <>
    <div><p className="font-semibold text-verde first-letter:uppercase">{dayLong(new Date(), p.tz)}</p>{total > 0 && <><p className="muted" role="status">{yes} de {total} {yes === 1 ? 'feito' : 'feitos'}{no > 0 && `, ${no} não ${no === 1 ? 'realizado' : 'realizados'}`}{late.length > 0 && `, ${late.length} sem registro`}</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-linha" aria-hidden><i className="block h-full rounded-full bg-esmeralda" style={{ width: `${(yes / total) * 100}%` }} /></div></>}</div>
    {stepsLeft > 0 && <Link prefetch={false} href={`/app/p/${id}/inicio`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bruma px-5 py-4 text-verde"><b>{stepsLeft === 1 ? 'Falta 1 dos primeiros passos' : `Faltam ${stepsLeft} dos 4 primeiros passos`}</b><span className="font-semibold underline underline-offset-4">Continuar</span></Link>}
    {data.pend.length > 0 && <Section title="Precisa de alguém"><ul className="rows">{data.pend.map((x) => <li key={x.id}><Link prefetch={false} href={`/app/p/${id}/pendencias`} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><b>{x.title}</b>{x.detail && `. ${x.detail}`}</span><span className={x.acked_at ? 'tag' : 'tag tag-a'}>{x.acked_at ? `Com ${x.acker ?? 'a equipe'}` : 'Ninguém assumiu'}</span></Link></li>)}</ul></Section>}
    {late.length > 0 && <Section title="Passou do horário, sem registro"><p className="hint">Pode ter sido feito e não anotado. Confira antes de registrar.</p><ul className="rows">{late.map(todo)}</ul></Section>}
    <Section title="A seguir">{next.length ? <><ul className="rows">{next.slice(0, cut).map(todo)}</ul>{next.length > cut && <details className="group border-t border-linha pt-3"><summary className="link inline-block py-2"><span className="group-open:hidden">Ver mais {next.length - cut} até o fim do dia</span><span className="hidden group-open:inline">Mostrar menos</span></summary><ul className="rows">{next.slice(cut).map(todo)}</ul></details>}</> : <Empty>{total ? 'Nada mais previsto para hoje.' : <>A rotina ainda está vazia. {p.perms.has('plan.write') && <Link className="link" prefetch={false} href={`/app/p/${id}/rotina`}>Montar a rotina</Link>}</>}</Empty>}</Section>
    {done.length > 0 && <details className="card group"><summary className="flex min-h-11 items-center justify-between gap-3"><span className="h2 font-semibold text-verde">Já registrado hoje ({done.length})</span><span className="link"><span className="group-open:hidden">Ver</span><span className="hidden group-open:inline">Fechar</span></span></summary><ul className="rows mt-2">{done.map(past)}</ul></details>}
  </>;
}
