import { createOrg } from '@/lib/actions';
import { Section } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Começar' };
export default function Page() { return <><h1 className="h1">Por onde vamos começar?</h1><div className="grid items-start gap-5 md:grid-cols-2">
  <Section title="Cuido de alguém em casa"><Form action={createOrg} label="Criar o caderno" hidden={{ tipo: 'domicilio' }}><p className="muted">Você será a pessoa responsável e poderá convidar família, cuidadores e profissionais.</p><label className="field">Nome da pessoa que recebe o cuidado<input name="nome" required /></label><label className="field">Data de nascimento<input type="date" name="nascimento" /></label></Form></Section>
  <Section title="Trabalho em uma instituição"><Form action={createOrg} label="Criar instituição"><p className="muted">Você será o proprietário da conta. Quem administra não vê informações de saúde. Convide o responsável técnico para isso.</p><label className="field">Nome da instituição<input name="nome" required /></label><label className="field">Tipo<select name="tipo" defaultValue="ilpi"><option value="ilpi">ILPI ou residencial</option><option value="home_care">Empresa de home care</option></select></label></Form></Section></div>
  <p className="msg">Esta versão é para testes com dados fictícios. Não cadastre pessoas reais.</p></>; }
