import Link from 'next/link';
import { register } from '@/lib/actions';
import { Shell } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Criar conta' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '' } = await searchParams;
  return <Shell title="Criar conta"><Form action={register} label="Criar conta" hidden={{ next }}><label className="field">Seu nome<input name="nome" autoComplete="name" required /></label><label className="field">E-mail<input name="email" type="email" autoComplete="email" required /></label><label className="field">Senha<input name="senha" type="password" autoComplete="new-password" minLength={10} required /><span className="hint">Pelo menos 10 caracteres.</span></label>
    <label className="check"><input type="checkbox" name="aceite" /><span>Li os <Link className="link" href="/termos">termos de uso</Link> e o <Link className="link" href="/privacidade">aviso de privacidade</Link>.</span></label></Form><p>Já tem conta? <Link className="link" href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Entrar</Link></p></Shell>;
}
