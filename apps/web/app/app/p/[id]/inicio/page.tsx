import { Check } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPatient } from '@/lib/server';
import { firstSteps } from '@/lib/steps';
export const metadata = { title: 'Primeiros passos' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, p = await getPatient(id), steps = await firstSteps(id);
  if (!steps) redirect(`/app/p/${id}`);
  const done = steps.filter((s) => s.done).length, next = steps.findIndex((s) => !s.done);
  return <><div><h2 className="text-[clamp(1.7rem,4vw,2.4rem)]">{next < 0 ? 'Tudo pronto para cuidar.' : 'O cuidado começa aqui.'}</h2><p className="mt-2 max-w-prose text-lg">{next < 0 ? 'Agora o dia a dia acontece na tela Hoje.' : `Quatro passos para organizar o cuidado de ${p.name.split(' ')[0]}. Faça na ordem que quiser.`}</p></div>
    <div><div className="flex justify-between text-sm"><span>{done} de 4 concluídos</span></div><div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden>{steps.map((s, i) => <i key={i} className={`h-1.5 rounded-full ${i < done ? 'bg-esmeralda' : 'bg-linha'}`} />)}</div></div>
    <ol className="card rows !py-2">{steps.map((s, i) => <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4"><span className={`grid h-10 w-10 flex-none place-items-center rounded-full font-bold ${s.done ? 'bg-esmeralda-t text-white' : 'bg-bruma text-verde'}`}>{s.done ? <Check size={20} aria-label="Concluído" /> : i + 1}</span><span className="min-w-[12rem] flex-1"><b className="text-lg text-verde">{s.title}</b><span className="muted block">{s.text}</span></span><Link prefetch={false} href={s.href} className={i === next ? 'btn btn-s' : 'btn btn-2 btn-s'}>{s.done ? 'Rever' : s.cta}</Link></li>)}</ol>
    <Link prefetch={false} href={`/app/p/${id}`} className={next < 0 ? 'btn justify-self-start' : 'link justify-self-start'}>Ir para Hoje</Link></>;
}
