import { ChevronLeft, LogOut, Plus } from 'lucide-react';
import Link from 'next/link';
import { logout } from '@/lib/actions';
import { Avatar, Logo } from './bits';
import { BottomNav, SideNav, type Item } from './nav';
/** Moldura da área logada: menu lateral no computador, barra inferior no celular. */
export function Frame({ user, items, label = 'Menu', space, action, children }: { user: { name: string; email: string }; items: Item[]; label?: string; space?: { name: string; detail: string; only?: boolean }; action?: string; children: React.ReactNode }) {
  const out = <form action={logout}><button className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-white/10" aria-label="Sair" title="Sair"><LogOut size={20} aria-hidden /></button></form>;
  return <div className="lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)]">
    <header className="no-print sticky top-0 z-20 flex items-center justify-between bg-verde px-4 py-2 text-white lg:hidden"><Link href="/app" aria-label="zelare, início"><Logo light /></Link><div className="flex items-center"><Link href="/app/conta" className="rounded-xl px-3 py-2.5">{user.name.replace(/^Dra?\. /, '').split(' ')[0]}</Link>{out}</div></header>
    <aside className="no-print sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto bg-verde px-4 py-6 text-white lg:flex">
      <Link href="/app" aria-label="zelare, início" className="px-2"><Logo light slogan /></Link>
      {space && !space.only && <Link href="/app" className="flex items-center gap-3 rounded-2xl border border-white/20 px-3 py-3 hover:bg-white/10"><ChevronLeft size={18} aria-hidden className="flex-none" /><span className="min-w-0"><b className="block truncate">{space.name}</b><span className="block truncate text-sm text-suave">{space.detail}</span></span></Link>}
      {action && <Link prefetch={false} href={action} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-white font-semibold text-verde hover:bg-suave"><Plus size={20} aria-hidden />Registrar</Link>}
      {items.length > 1 && <SideNav items={items} label={label} />}
      <div className="mt-auto flex items-center gap-3 border-t border-white/15 pt-4"><Avatar name={user.name} /><Link href="/app/conta" className="min-w-0 flex-1"><b className="block truncate">{user.name}</b><span className="block text-sm text-suave">Minha conta</span></Link>{out}</div>
    </aside>
    <main className={`mx-auto grid w-full max-w-5xl content-start gap-5 px-4 py-6 lg:px-10 lg:py-9 lg:pb-10 ${items.length > 1 ? 'pb-32' : ''}`}>{children}</main>
    {items.length > 1 && <BottomNav items={items} label={label} action={action} />}
  </div>;
}
