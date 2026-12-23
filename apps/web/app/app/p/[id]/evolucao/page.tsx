import { ROLES, type Role } from '@zelare/domain';
import { addNote } from '@/lib/actions';
import { dt } from '@/lib/format';
import { openChart } from '@/lib/server';
import { Empty, Section } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Evolução' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { p, data } = await openChart(id, 'note.read', 'evolucao', (q, p) => q("select n.*, coalesce(u.name,'Profissional') author from notes n left join users u on u.id=n.author_id where patient_id=$1 order by created_at desc limit 100", [p.id]));
  return <>{p.perms.has('note.write') && <Section title="Nova evolução"><Form action={addNote} label="Registrar evolução" hidden={{ p: id }}><label className="field">Texto<textarea name="texto" className="!min-h-40" required /></label><p className="hint">Depois de registrada, a evolução não pode ser editada. Para corrigir, escreva uma nova. O Zelare ainda não tem assinatura digital ICP-Brasil.</p></Form></Section>}
    <Section title="Histórico">{data.length ? <ul className="rows">{data.map((n) => <li key={n.id} className="py-4"><b>{n.author}</b> <span className="muted">{ROLES[n.author_role as Role]?.toLowerCase()}, {dt(n.created_at, p.tz)}</span><p className="mt-1 max-w-prose whitespace-pre-wrap">{n.body}</p></li>)}</ul> : <Empty>Nenhuma evolução registrada.</Empty>}</Section></>;
}
