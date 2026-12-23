import Link from 'next/link';
import { Logo } from './bits';
export const Legal = ({ title, items }: { title: string; items: [string, string][] }) => <main className="mx-auto grid max-w-2xl gap-6 px-5 py-8"><Link href="/" className="justify-self-start"><Logo /></Link><h1 className="h1">{title}</h1><p className="msg msg-a">Minuta técnica. Precisa de revisão jurídica antes de qualquer uso com pessoas reais.</p>{items.map(([h, t]) => <section key={h}><h2 className="h2 mb-1">{h}</h2><p>{t}</p></section>)}</main>;
