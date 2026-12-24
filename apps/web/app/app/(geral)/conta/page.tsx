import Link from 'next/link';
import { auth } from '@zelare/db';
import { changePassword, logoutOthers } from '@/lib/actions';
import { dt } from '@/lib/format';
import { getDb, needUser } from '@/lib/server';
import { Section } from '@/ui/bits';
import { Form } from '@/ui/form';
import { Totp } from '@/ui/totp';
export const metadata = { title: 'Minha conta' };
export default async function Page() {
  const u = await needUser(), ss = await auth(await getDb()).sessions(u.id);
  return <><h1 className="h1">Minha conta</h1><p className="muted">{u.name}, {u.email}</p>
    <Section title="Verificação em duas etapas">{u.totp_enabled ? <p>Ativa. Ao entrar, pedimos o código do seu aplicativo autenticador.</p> : <Totp />}</Section>
    <Section title="Trocar a senha"><Form action={changePassword} label="Trocar senha" className="grid max-w-sm gap-4"><label className="field">Senha atual<input type="password" name="atual" autoComplete="current-password" /></label><label className="field">Nova senha<input type="password" name="nova" autoComplete="new-password" minLength={10} /></label></Form></Section>
    <Section title="Onde você está conectado"><ul className="rows mb-4">{ss.map((s, i) => <li key={i} className="py-2">{/Mobile|Android|iPhone/.test(s.label) ? 'Celular' : 'Computador'}, {/Edg/.test(s.label) ? 'Edge' : /Chrome/.test(s.label) ? 'Chrome' : /Firefox/.test(s.label) ? 'Firefox' : /Safari/.test(s.label) ? 'Safari' : 'navegador'}. Último uso em {dt(s.last_seen, 'America/Sao_Paulo')}</li>)}</ul><Form action={logoutOthers} label="Sair dos outros aparelhos" btn="btn btn-2 btn-s" /></Section>
    <Link href="/app/novo" className="link justify-self-start">Acompanhar outra pessoa ou cadastrar instituição</Link></>;
}
