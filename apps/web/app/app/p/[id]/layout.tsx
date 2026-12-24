import type { Permission } from '@zelare/domain';
import { asMe, getPatient, needUser } from '@/lib/server';
import { firstSteps } from '@/lib/steps';
import { age, dateBr } from '@/lib/format';
import { Avatar } from '@/ui/bits';
import { Frame } from '@/ui/frame';
import type { Item } from '@/ui/nav';
const TABS: [string, string, Permission, Item['icon'], string?][] = [['', 'Hoje', 'record.read', 'hoje'], ['caderno', 'Caderno', 'record.read', 'caderno'], ['medicamentos', 'Medicamentos', 'med.read', 'remedio', 'Remédios'], ['plantao', 'Plantão', 'handoff.read', 'plantao'], ['pendencias', 'Pendências', 'record.read', 'pendencia'], ['indicadores', 'Indicadores', 'record.read', 'sinais'], ['evolucao', 'Evolução', 'note.read', 'evolucao'], ['relatorio', 'Relatórios', 'record.read', 'relatorio'], ['perfil', 'Perfil', 'patient.read', 'perfil'], ['equipe', 'Pessoas', 'patient.read', 'pessoas'], ['resumo', 'Resumo da família', 'family.read', 'familia']];
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params, p = await getPatient(id), u = await needUser(), steps = await firstSteps(id), left = steps?.filter((s) => !s.done).length ?? 0;
  const open = p.perms.has('record.read') ? ((await asMe((q) => q('select count(*)::int n from pendings where patient_id=$1 and closed_at is null', [id])))[0]!.n as number) : 0;
  const items: Item[] = TABS.filter(([, , k]) => p.perms.has(k)).map(([a, label, , icon, short]) => ({ href: a ? `/app/p/${id}/${a}` : `/app/p/${id}`, label, short, icon, note: a === 'pendencias' && open ? String(open) : undefined }));
  if (left) items.push({ href: `/app/p/${id}/inicio`, label: 'Primeiros passos', icon: 'inicio', note: `${4 - left}/4` });
  return <Frame user={u} items={items} label="Áreas do paciente" space={{ name: p.name, detail: p.kind === 'domicilio' ? 'Cuidado em casa' : p.org }}>
    <header className="flex items-center gap-4"><Avatar name={p.name} big /><div><h1 className="h1">{p.name}</h1><p className="muted">{[age(p.birth) && `${age(p.birth)} anos`, p.birth && `nascimento ${dateBr(p.birth)}`, p.room && `quarto ${p.room}`, p.org].filter(Boolean).join(', ')}</p></div></header>{children}</Frame>;
}
