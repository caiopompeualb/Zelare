'use client';
import { Activity, ArrowLeftRight, Building2, CalendarCheck, CircleAlert, CircleUserRound, Ellipsis, FileText, Heart, LayoutGrid, Leaf, NotebookPen, Pill, Plus, Stethoscope, UserRound, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, useEffect, useRef } from 'react';
const ICON = { hoje: CalendarCheck, caderno: NotebookPen, remedio: Pill, sinais: Activity, plantao: ArrowLeftRight, pendencia: CircleAlert, evolucao: Stethoscope, perfil: UserRound, relatorio: FileText, pessoas: Users, familia: Heart, inicio: Leaf, casa: Building2, painel: LayoutGrid, conta: CircleUserRound } satisfies Record<string, LucideIcon>;
export type Item = { href: string; label: string; short?: string; icon: keyof typeof ICON; note?: string; /** Outras páginas que pertencem a este item. */ within?: string[] };
const useOn = () => { const p = usePathname(); return (h: string, within?: string[]) => (p === h ? 'page' as const : within?.includes(p) ? 'true' as const : undefined); };
export function SideNav({ items, label }: { items: Item[]; label: string }) {
  const on = useOn();
  return <nav aria-label={label} className="grid gap-1">{items.map((i) => { const I = ICON[i.icon]; return <Link key={i.href} prefetch={false} href={i.href} aria-current={on(i.href, i.within)} className="flex min-h-11 items-center gap-3.5 rounded-xl px-3.5 py-2 text-white/85 hover:bg-white/10 aria-[current]:bg-bruma aria-[current]:font-semibold aria-[current]:text-verde"><I size={20} strokeWidth={1.8} aria-hidden className="flex-none" /><span className="min-w-0 flex-1">{i.label}</span>{i.note && <span className="text-sm">{i.note}</span>}</Link>; })}</nav>;
}
/** Barra inferior do celular: quatro atalhos e o restante em "Mais". */
export function BottomNav({ items, label, action }: { items: Item[]; label: string; action?: string }) {
  const on = useOn(), path = usePathname(), ref = useRef<HTMLDetailsElement>(null), many = items.length > (action ? 4 : 5), main = many ? items.slice(0, action ? 3 : 4) : items, rest = many ? items.slice(action ? 3 : 4) : [];
  useEffect(() => { if (ref.current) ref.current.open = false; }, [path]);
  const cell = 'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[.8rem] text-pedra aria-[current]:font-semibold aria-[current]:text-verde aria-[current]:bg-bruma';
  return <nav aria-label={label} className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-linha bg-white px-2 pb-[max(.4rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden"><div className="mx-auto grid max-w-lg grid-flow-col gap-1 [grid-auto-columns:1fr]">
    {main.map((i, n) => { const I = ICON[i.icon]; return <Fragment key={i.href}>{action && n === Math.ceil(main.length / 2) && <Link prefetch={false} href={action} aria-current={on(action)} className="flex min-h-14 flex-col items-center justify-end gap-0.5 text-[.8rem] font-semibold text-verde"><span className="-mt-6 grid h-13 w-13 place-items-center rounded-full bg-verde text-white shadow-[0_6px_18px_rgb(20_63_54/.3)]"><Plus size={26} aria-hidden /></span><span className="pb-1">Registrar</span></Link>}<Link prefetch={false} href={i.href} aria-current={on(i.href, i.within)} className={cell}><I size={22} strokeWidth={1.8} aria-hidden /><span>{i.short ?? i.label}{i.note && <span className="ml-1 font-semibold text-alerta">{i.note}</span>}</span></Link></Fragment>; })}
    {rest.length > 0 && <details ref={ref} className="group relative" onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.open = false; }}><summary className={`${cell} ${rest.some((i) => on(i.href)) ? '!bg-bruma !font-semibold !text-verde' : ''}`}><Ellipsis size={22} aria-hidden />Mais</summary><div className="absolute bottom-[calc(100%+.9rem)] right-0 grid w-64 gap-0.5 rounded-2xl border border-linha bg-white p-2 shadow-[0_12px_40px_rgb(20_63_54/.18)]">{rest.map((i) => { const I = ICON[i.icon]; return <Link key={i.href} prefetch={false} href={i.href} aria-current={on(i.href, i.within)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 aria-[current]:bg-bruma aria-[current]:font-semibold"><I size={20} strokeWidth={1.8} aria-hidden />{i.label}</Link>; })}</div></details>}
  </div></nav>;
}
/** Páginas irmãs dentro de um item do menu. Só aparece quando há mais de uma. */
export function SubNav({ groups }: { groups: { href: string; label: string; note?: string }[][] }) {
  const path = usePathname(), g = groups.find((x) => x.length > 1 && x.some((i) => i.href === path));
  return g ? <nav aria-label="Nesta área" className="no-print flex flex-wrap gap-2">{g.map((i) => <Link key={i.href} prefetch={false} href={i.href} aria-current={i.href === path ? 'page' : undefined} className="chip !bg-white border border-linha aria-[current]:!bg-verde">{i.label}{i.note && <span className="ml-1.5 font-bold">{i.note}</span>}</Link>)}</nav> : null;
}
