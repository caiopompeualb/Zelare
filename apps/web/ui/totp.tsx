'use client';
import { useActionState } from 'react';
import { confirmTotp, startTotp } from '@/lib/actions';
import { Form } from './form';
export function Totp() {
  const [s, go, busy] = useActionState(startTotp, {});
  if (!s.link) return <form action={() => go()} className="grid gap-3"><p>Protege sua conta mesmo se alguém descobrir a senha. Recomendada para toda a equipe.</p>{s.error && <p className="msg msg-e">{s.error}</p>}<button className="btn btn-2 justify-self-start" disabled={busy}>Ativar</button></form>;
  return <div className="grid gap-4"><p>No aplicativo autenticador, escolha “inserir chave” e digite:</p><code data-testid="chave" className="break-all rounded-xl bg-marfim p-3 text-lg">{s.link}</code><p className="hint">Guarde esta chave em local seguro. Ela é a única forma de recuperar o acesso se você perder o celular.</p><Form action={confirmTotp} label="Confirmar"><label className="field max-w-xs">Código de 6 números<input name="codigo" inputMode="numeric" autoComplete="one-time-code" /></label></Form></div>;
}
