import 'server-only';
import { join } from 'node:path';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { auth, migrate, openDb, seed, type Db, type Q, type User } from '@zelare/db';
import { ORG_ADMIN_ROLES, type Permission, type Role } from '@zelare/domain';

const g = globalThis as unknown as { __zelare?: Promise<Db> };
/** Sem DATABASE_URL, usa um PostgreSQL embutido com dados fictícios. Em produção isso exige ZELARE_EMBEDDED=1 explícito. */
export const embedded = !process.env.DATABASE_URL && (process.env.NODE_ENV !== 'production' || process.env.ZELARE_EMBEDDED === '1');
export function getDb(): Promise<Db> {
  return (g.__zelare ??= (async () => {
    if (process.env.DATABASE_URL) return openDb(process.env.DATABASE_URL);
    if (!embedded) throw new Error('DATABASE_URL não configurada.');
    const root = join(process.cwd(), '../..'), db = await openDb(process.env.ZELARE_DATA ?? join(root, '.data/pg'));
    await migrate(db, join(root, 'packages/db/migrations'));
    if (!(await db.system((q) => q('select 1 from users limit 1')))[0]) await seed(db);
    return db;
  })().catch((e) => { g.__zelare = undefined; throw e; }));
}
const secure = process.env.NODE_ENV === 'production' && !embedded;
export const COOKIE = secure ? '__Host-zelare' : 'zelare';
export const setSession = async (t: string) => { (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 7 * 86400 }); };
export const token = async () => (await cookies()).get(COOKIE)?.value ?? '';
export const client = async () => { const h = await headers(); return { ip: h.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'local', ua: h.get('user-agent') ?? '' }; };
export const current = cache(async () => auth(await getDb()).session(await token()));
export async function needUser(): Promise<User> { const s = await current(); if (!s || !s.mfaOk) redirect('/entrar'); return s.user; }
export async function asMe<T>(fn: (q: Q, me: User) => Promise<T>): Promise<T> { const me = await needUser(); return (await getDb()).asUser(me.id, (q) => fn(q, me)); }

export type Membership = { id: string; org_id: string; role: Role; unit_id: string | null; org: string; kind: string; council: string | null };
export const myOrgs = cache(() => asMe((q, me) => q<Membership>('select m.id, m.org_id, m.role, m.unit_id, m.council, o.name org, o.kind from memberships m join orgs o on o.id=m.org_id where m.user_id=$1 and m.active order by o.name', [me.id])));
export const isOrgAdmin = (r: string) => (ORG_ADMIN_ROLES as string[]).includes(r);

export type Patient = { id: string; name: string; birth: string | null; room: string | null; status: string; org_id: string; org: string; kind: string; tz: string; unit: string | null; perms: Set<Permission>; role: Role | null };
const UUID = /^[0-9a-f-]{36}$/;
export const getPatient = cache(async (id: string): Promise<Patient> => {
  if (!UUID.test(id)) notFound();
  const p = await asMe(async (q, me) => {
    const r = (await q('select p.id,p.name,p.birth,p.room,p.status,p.org_id,o.name org,o.kind,o.tz,u.name unit from patients p join orgs o on o.id=p.org_id left join units u on u.id=p.unit_id where p.id=$1', [id]))[0];
    if (!r) return null;
    const perms = new Set((await q<{ p: Permission }>('select app.perms($1) p', [id])).map((x) => x.p));
    const role = (await q('select role from patient_access where patient_id=$1 and user_id=$2 and revoked_at is null union all select role from memberships where org_id=$3 and user_id=$2 and active limit 1', [id, me.id, r.org_id]))[0]?.role ?? null;
    return { ...r, perms, role } as Patient;
  });
  if (!p) notFound();
  return p;
});
/** Abre uma área do prontuário: exige a permissão e deixa registro de leitura na auditoria. */
export async function openChart<T>(id: string, perm: Permission, area: string, fn: (q: Q, p: Patient, me: User) => Promise<T>) {
  const p = await getPatient(id);
  if (!p.perms.has(perm)) { if (p.perms.has('family.read') && perm !== 'family.read') redirect(`/app/p/${id}/resumo`); notFound(); }
  const data = await asMe(async (q, me) => { await q("select app.log('leitura',$1,null,$2)", [area, id]); return fn(q, p, me); });
  return { p, data };
}
/** Quem acompanha uma só pessoa, sem vínculo com instituição, entra direto nela. */
export const onlyPatient = cache(async (): Promise<string | null> => {
  if ((await needUser()).platform_admin || (await myOrgs()).some((o) => o.kind !== 'domicilio')) return null;
  const r = await asMe((q) => q<{ id: string }>("select id from patients where status='ativo' limit 2"));
  if (r.length !== 1) return null;
  const p = await getPatient(r[0]!.id);
  return p.perms.has('record.read') || p.perms.has('family.read') ? p.id : null;
});
