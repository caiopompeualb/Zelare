import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ROLES } from '@zelare/domain';
import { day } from '@/lib/care';
import { age } from '@/lib/format';
import { asMe, getPatient, isOrgAdmin, myOrgs, needUser } from '@/lib/server';
import { Avatar } from '@/ui/bits';
export const metadata = { title: 'Início' };
export default async function Page() {
  const me = await needUser(), orgs = await myOrgs();
  const ids = await asMe((q) => q<{ id: string }>("select id from patients where status='ativo' order by name limit 200"));
  if (me.platform_admin && !orgs.length) redirect('/app/admin');
  if (!ids.length && !orgs.length) redirect('/app/novo');
  const list = await Promise.all(ids.map(async ({ id }) => { const p = await getPatient(id); if (!p.perms.has('record.read')) return { p, late: 0, next: null, open: 0 };
    return asMe(async (q) => { const d = await day(q, p), o = (await q('select count(*)::int n from pendings where patient_id=$1 and closed_at is null', [id]))[0]!.n; return { p, late: d.filter((x) => x.late && !x.exec && x.allowed).length, next: d.find((x) => !x.late && !x.exec && x.allowed) ?? null, open: o as number }; }); }));
  list.sort((a, b) => b.late + b.open - a.late - a.open);
  const insts = orgs.filter((o) => o.kind !== 'domicilio');
  return <><h1 className="h1">Olá, {me.name.replace(/^Dra?\. /, '').split(' ')[0]}</h1>
    {insts.length > 0 && <div className="flex flex-wrap gap-2">{insts.filter((o, i) => insts.findIndex((x) => x.org_id === o.org_id) === i).map((o) => <Link key={o.org_id} className="btn btn-2 btn-s" href={`/app/instituicao/${o.org_id}`}>{o.org}, {ROLES[o.role].toLowerCase()}</Link>)}</div>}
    <section className="card"><h2 className="h2 mb-1">{ids.length === 1 ? 'Quem você acompanha' : 'Pessoas que você acompanha'}</h2>
      {list.length === 0 && <p className="muted py-3">Nenhum paciente vinculado a você. Peça à coordenação para fazer o vínculo.</p>}
      <ul className="rows">{list.map(({ p, late, next, open }) => { const admin = !p.perms.has('patient.read') && !p.perms.has('family.read'), body = <><Avatar name={p.name} /><span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2"><span className="min-w-[12rem] flex-1"><b className="text-lg text-verde">{p.name}</b><span className="muted block text-[.95rem]">{[age(p.birth) && `${age(p.birth)} anos`, p.room && `quarto ${p.room}`, p.unit ?? p.org].filter(Boolean).join(', ')}</span>{next && <span className="block text-[.95rem]">Próximo: {next.time}, {next.title}</span>}</span><span className="flex flex-wrap gap-1.5">{late > 0 && <span className="tag tag-a">{late} sem registro</span>}{open > 0 && <span className="tag tag-a">{open} {open === 1 ? 'pendência' : 'pendências'}</span>}</span></span></>;
        return <li key={p.id}>{admin ? <div className="flex items-center gap-4 py-4">{body}</div> : <Link prefetch={false} href={`/app/p/${p.id}`} className="-mx-3 flex items-center gap-4 rounded-2xl px-3 py-4 hover:bg-bruma">{body}</Link>}</li>; })}</ul>
      {insts.some((o) => isOrgAdmin(o.role)) && <p className="hint mt-3">Seu papel é administrativo: você vê quem está na casa, mas não informações de saúde.</p>}</section>
    <Link href="/app/novo" className="link justify-self-start">Acompanhar outra pessoa ou cadastrar instituição</Link></>;
}
