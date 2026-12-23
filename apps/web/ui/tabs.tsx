'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
export function Tabs({ base, tabs }: { base: string; tabs: [string, string][] }) {
  const path = usePathname(), ref = useRef<HTMLElement>(null);
  useEffect(() => { const n = ref.current, a = n?.querySelector<HTMLElement>('[aria-current]'); if (n && a) n.scrollLeft = a.offsetLeft - n.offsetLeft - 40; }, [path]);
  if (tabs.length < 2) return null;
  return <nav ref={ref} aria-label="Áreas do paciente" className="no-print -mx-4 flex gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none]">{tabs.map(([s, l]) => { const h = s ? `${base}/${s}` : base; return <Link key={s} prefetch={false} href={h} aria-current={path === h ? 'page' : undefined} className="chip flex-none !bg-transparent aria-[current]:!bg-verde">{l}</Link>; })}</nav>;
}
