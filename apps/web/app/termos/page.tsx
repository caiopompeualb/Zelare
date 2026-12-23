import { Legal } from '@/ui/legal';
export const metadata = { title: 'Termos de uso' };
export default function Page() { return <Legal title="Termos de uso" items={[
  ['Uso de teste', 'Esta versão serve para avaliação com dados fictícios. Não cadastre pessoas reais.'],
  ['O que o Zelare faz', 'Organiza registros e a comunicação entre quem cuida. Não faz diagnóstico, não prescreve, não altera tratamentos e não substitui a avaliação de um profissional.'],
  ['Emergências', 'O Zelare não monitora pacientes em tempo real e não aciona socorro. Em emergência, ligue 192.'],
  ['Sua conta', 'A conta é pessoal. Tudo o que você registra fica identificado com seu nome. Não compartilhe a senha.'],
  ['Instituições', 'O sistema não comprova conformidade sanitária ou profissional. A definição de quem pode administrar medicamentos é da instituição e de seu responsável técnico.']]} />; }
