import Link from 'next/link';
import { auth } from '@zelare/db';
import { ROLES, type Role } from '@zelare/domain';
import { acceptInvite, logout } from '@/lib/actions';
import { current, getDb } from '@/lib/server';
import { Shell } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Convite', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, i = await auth(await getDb()).invite(token), s = await current(), me = s?.mfaOk ? s.user : null, next = encodeURIComponent(`/convite/${token}`);
  if (!i) return <Shell title="Convite indisponível"><p>Este convite já foi usado, venceu ou não existe. Peça um novo a quem convidou você.</p></Shell>;
  return <Shell title="Você recebeu um convite"><p>{i.by_name} convidou você para participar do cuidado em <b>{i.org}</b> como <b>{ROLES[i.role as Role].toLowerCase()}</b>.</p>
    {!me ? <><p>O convite vale só para <b>{i.email}</b>. Entre ou crie a conta com esse e-mail.</p><div className="flex flex-wrap gap-3">{i.has_account ? <Link className="btn" href={`/entrar?next=${next}`}>Entrar</Link> : <Link className="btn" href={`/cadastro?next=${next}`}>Criar conta</Link>}</div></>
      : me.email !== i.email ? <><p className="msg msg-e">Você entrou como {me.email}. Saia e entre com {i.email}.</p><form action={logout}><button className="btn btn-2">Sair</button></form></>
        : <Form action={acceptInvite} label="Aceitar convite" hidden={{ token }}><p>Tudo o que você ler ou registrar fica identificado com seu nome.</p></Form>}</Shell>;
}
