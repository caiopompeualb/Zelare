import Link from 'next/link';
import { logout } from '@/lib/actions';
import { needUser } from '@/lib/server';
import { Logo } from '@/ui/bits';
export const metadata = { robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await needUser();
  return <><header className="no-print bg-verde text-white"><div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3"><Link href="/app" aria-label="Início"><Logo light /></Link><nav className="flex items-center gap-1 text-[.95rem]">{u.platform_admin && <Link className="rounded-full px-3 py-2.5 hover:bg-white/10" href="/app/admin">Plataforma</Link>}<Link className="rounded-full px-3 py-2.5 hover:bg-white/10" href="/app/conta">{u.name.replace(/^Dra?\. /, '').split(' ')[0]}</Link><form action={logout}><button className="rounded-full px-3 py-2.5 hover:bg-white/10">Sair</button></form></nav></div></header><main className="mx-auto grid max-w-5xl gap-5 px-4 py-6">{children}</main></>;
}
