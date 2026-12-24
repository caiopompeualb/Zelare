import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DEMO_PASSWORD } from '@zelare/db';
import { login, mfa } from '@/lib/actions';
import { current, embedded } from '@/lib/server';
import { Logo, Shell } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Entrar' };
const DEMO: [string, string][] = [['cuid', 'Cuidadora, Joana Freitas'], ['fam', 'Filha, Clara Menezes'], ['enf', 'Enfermeira, Márcia Dias'], ['tec', 'Técnico de enfermagem, Tiago Reis'], ['med', 'Médica, Dra. Helena Couto'], ['rt', 'Responsável técnica, Renata Lopes'], ['dono', 'Dono da instituição, Paulo Nogueira'], ['resp', 'Família que cuida em casa, Ana Ribeiro'], ['admin', 'Administração do Zelare']];
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; codigo?: string }> }) {
  const { next = '', codigo } = await searchParams, s = await current();
  if (s?.mfaOk) redirect('/app');
  if (s && codigo) return <Shell title="Código de verificação"><Form action={mfa} label="Confirmar" hidden={{ next }}><label className="field">Código do aplicativo autenticador<input name="codigo" inputMode="numeric" autoComplete="one-time-code" autoFocus /></label></Form></Shell>;
  return <main className="grid min-h-dvh bg-white lg:grid-cols-2">
    <section className="flex flex-col justify-between gap-10 bg-verde px-6 py-6 text-white lg:px-16 lg:py-14"><Link href="/" aria-label="zelare, página inicial" className="justify-self-start"><Logo light slogan /></Link>
      <div className="hidden lg:block"><p className="text-[clamp(2.6rem,4.4vw,4rem)] font-semibold leading-[1.06] tracking-tight">Mais presença.<br />Mais clareza.<br /><span className="text-suave">Mais cuidado.</span></p><p className="mt-6 max-w-md text-lg text-white/85">Família e profissionais em torno de quem mais importa. O que um registra, o próximo encontra.</p></div>
      <p className="hidden text-sm text-suave lg:block">O Zelare não é um serviço de emergência. Em emergência, ligue 192.</p></section>
    <section className="mx-auto grid w-full max-w-lg content-center gap-6 px-5 py-9"><div><h1 className="text-[clamp(1.8rem,4vw,2.4rem)]">Seu espaço de cuidado</h1><p className="muted mt-1">Entre para ver o dia de quem você acompanha.</p></div>
      {embedded && <div className="rounded-2xl bg-bruma p-5"><h2 className="h3 mb-3">Conhecer com dados fictícios</h2><Form action={login} label="Abrir demonstração" hidden={{ next, senha: DEMO_PASSWORD }}><label className="field">Ver como<select name="email">{DEMO.map(([e, l]) => <option key={e} value={`${e}@demo.zelare.test`}>{l}</option>)}</select></label></Form></div>}
      <Form action={login} label="Entrar" hidden={{ next }} btn={embedded ? 'btn btn-2' : 'btn'}><label className="field">E-mail<input name="email" type="email" autoComplete="email" required /></label><label className="field">Senha<input name="senha" type="password" autoComplete="current-password" required /></label></Form>
      <p>Ainda não tem conta? <Link className="link" href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Criar conta</Link></p></section></main>;
}
