import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DEMO_PASSWORD } from '@zelare/db';
import { login, mfa } from '@/lib/actions';
import { current, embedded } from '@/lib/server';
import { Shell } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Entrar' };
const DEMO = [['cuid', 'Joana, cuidadora'], ['fam', 'Clara, filha de Helena'], ['med', 'Dra. Helena, médica'], ['enf', 'Márcia, enfermeira'], ['rt', 'Renata, responsável técnica'], ['dono', 'Paulo, dono da instituição'], ['resp', 'Ana, cuida da mãe em casa'], ['admin', 'Equipe Zelare']];
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; codigo?: string }> }) {
  const { next = '', codigo } = await searchParams, s = await current();
  if (s?.mfaOk) redirect('/app');
  if (s && codigo) return <Shell title="Código de verificação"><Form action={mfa} label="Confirmar" hidden={{ next }}><label className="field">Código do aplicativo autenticador<input name="codigo" inputMode="numeric" autoComplete="one-time-code" autoFocus /></label></Form></Shell>;
  return <Shell title="Entrar"><Form action={login} label="Entrar" hidden={{ next }}><label className="field">E-mail<input name="email" type="email" autoComplete="email" required /></label><label className="field">Senha<input name="senha" type="password" autoComplete="current-password" required /></label></Form>
    <p>Ainda não tem conta? <Link className="link" href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Criar conta</Link></p>
    {embedded && <div className="rounded-2xl bg-marfim p-4"><b>Contas de demonstração</b><p className="hint">Pessoas fictícias. Senha de todas: <code>{DEMO_PASSWORD}</code></p><ul className="mt-2 text-sm">{DEMO.map(([e, l]) => <li key={e}><code>{e}@demo.zelare.test</code>, {l}</li>)}</ul></div>}</Shell>;
}
