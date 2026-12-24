import { redirect } from 'next/navigation';
import { asMe, getPatient } from '@/lib/server';
import { Section } from '@/ui/bits';
import { Dictation, RecordForm } from '@/ui/record';
export const metadata = { title: 'Registrar' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tipo?: string; tarefa?: string; hora?: string }> }) {
  const { id } = await params, sp = await searchParams, p = await getPatient(id), task = sp.tarefa && sp.hora ? { id: sp.tarefa, time: sp.hora } : undefined;
  if (!p.perms.has('record.write')) redirect(`/app/p/${id}`);
  const relato = (await asMe((q) => q("select enabled from feature_flags where key='relato_estruturado'")))[0]?.enabled;
  return <><Section title={task ? 'Concluir com detalhes' : 'O que aconteceu?'}><RecordForm key={`${sp.tipo}${sp.tarefa}${sp.hora}`} p={id} initial={sp.tipo} task={task} /></Section>
    {relato && !task && <Section title="Ou conte com suas palavras"><Dictation p={id} /></Section>}</>;
}
