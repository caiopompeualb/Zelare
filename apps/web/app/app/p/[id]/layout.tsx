import type { Permission } from '@zelare/domain';
import { getPatient } from '@/lib/server';
import { age, dateBr } from '@/lib/format';
import { Avatar } from '@/ui/bits';
import { Tabs } from '@/ui/tabs';
const TABS: [string, string, Permission][] = [['', 'Hoje', 'record.read'], ['caderno', 'Caderno', 'record.read'], ['medicamentos', 'Medicamentos', 'med.read'], ['indicadores', 'Indicadores', 'record.read'], ['plantao', 'Plantão', 'handoff.read'], ['pendencias', 'Pendências', 'record.read'], ['evolucao', 'Evolução', 'note.read'], ['perfil', 'Perfil', 'patient.read'], ['relatorio', 'Relatório', 'record.read'], ['equipe', 'Pessoas', 'patient.read'], ['resumo', 'Resumo da família', 'family.read']];
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params, p = await getPatient(id);
  return <><header className="flex items-center gap-4"><Avatar name={p.name} big /><div><h1 className="h1">{p.name}</h1><p className="muted">{[age(p.birth) && `${age(p.birth)} anos`, `nascimento ${dateBr(p.birth)}`, p.room && `quarto ${p.room}`, p.org].filter(Boolean).join(', ')}</p></div></header>
    <Tabs base={`/app/p/${id}`} tabs={TABS.filter(([, , k]) => p.perms.has(k)).map(([a, b]) => [a, b])} />{children}</>;
}
