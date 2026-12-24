import type { Permission } from '@zelare/domain';
import { asMe, getPatient, needUser, onlyPatient } from '@/lib/server';
import { age, dateBr } from '@/lib/format';
import { Avatar } from '@/ui/bits';
import { Frame } from '@/ui/frame';
import { SubNav, type Item } from '@/ui/nav';
/** Quatro áreas. Cada uma reúne páginas que respondem à mesma pergunta de quem cuida. */
const AREAS: { label: string; icon: Item['icon']; pages: [string, string, Permission][] }[] = [
  { label: 'Hoje', icon: 'hoje', pages: [['', 'Agora', 'record.read'], ['pendencias', 'Pendências', 'record.read'], ['plantao', 'Plantão', 'handoff.read']] },
  { label: 'Histórico', icon: 'caderno', pages: [['caderno', 'Registros', 'record.read'], ['indicadores', 'Medidas', 'record.read'], ['evolucao', 'Evolução', 'note.read'], ['relatorio', 'Relatório', 'record.read']] },
  { label: 'Remédios', icon: 'remedio', pages: [['medicamentos', 'Remédios', 'med.read']] },
  { label: 'Ficha', icon: 'perfil', pages: [['perfil', 'Perfil', 'patient.read'], ['rotina', 'Rotina', 'plan.write'], ['equipe', 'Pessoas', 'patient.read'], ['resumo', 'Resumo da família', 'family.read']] },
];
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params, p = await getPatient(id), u = await needUser(), base = `/app/p/${id}`;
  const open = p.perms.has('record.read') ? ((await asMe((q) => q('select count(*)::int n from pendings where patient_id=$1 and closed_at is null', [id])))[0]!.n as number) : 0;
  const areas = AREAS.map((a) => ({ ...a, pages: a.pages.filter(([, , k]) => p.perms.has(k)).map(([s, label]) => ({ href: s ? `${base}/${s}` : base, label, note: s === 'pendencias' && open ? String(open) : undefined })) })).filter((a) => a.pages.length);
  const items: Item[] = areas.map((a) => ({ href: a.pages[0]!.href, label: a.pages.length === 1 ? a.pages[0]!.label.replace('Agora', a.label) : a.label, icon: a.icon, within: a.pages.map((x) => x.href), note: a.pages.find((x) => x.note)?.note }));
  return <Frame user={u} items={items} label="Áreas do paciente" action={p.perms.has('record.write') ? `${base}/registrar` : undefined} space={{ name: p.name, detail: p.kind === 'domicilio' ? 'Cuidado em casa' : p.org, only: (await onlyPatient()) === id }}>
    <header className="flex items-center gap-4"><Avatar name={p.name} big /><div><h1 className="h1">{p.name}</h1><p className="muted">{[age(p.birth) && `${age(p.birth)} anos`, p.birth && `nascimento ${dateBr(p.birth)}`, p.room && `quarto ${p.room}`, p.org].filter(Boolean).join(', ')}</p></div></header><SubNav groups={areas.map((a) => a.pages)} />{children}</Frame>;
}
