import { myOrgs, needUser } from '@/lib/server';
import { Frame } from '@/ui/frame';
import type { Item } from '@/ui/nav';
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await needUser(), orgs = (await myOrgs()).filter((o, i, a) => o.kind !== 'domicilio' && a.findIndex((x) => x.org_id === o.org_id) === i);
  const items: Item[] = [...(u.platform_admin && !orgs.length ? [] : [{ href: '/app', label: 'Pessoas sob cuidado', short: 'Pessoas', icon: 'pessoas' as const }]), ...orgs.map((o) => ({ href: `/app/instituicao/${o.org_id}`, label: o.org, short: 'Instituição', icon: 'casa' as const })), ...(u.platform_admin ? [{ href: '/app/admin', label: 'Plataforma', icon: 'painel' as const }] : []), { href: '/app/conta', label: 'Minha conta', short: 'Conta', icon: 'conta' as const }];
  return <Frame user={u} items={items}>{children}</Frame>;
}
