import { Legal } from '@/ui/legal';
export const metadata = { title: 'Privacidade' };
export default function Page() { return <Legal title="Aviso de privacidade" items={[
  ['Situação atual', 'O Zelare está em desenvolvimento e aceita somente dados fictícios. Os controles abaixo já existem no sistema, mas o tratamento de dados reais só começa depois de definir a empresa responsável, o encarregado e as bases legais.'],
  ['O que é guardado', 'Conta: nome, e-mail e senha protegida. Cuidado: perfil do paciente, registros, medicamentos, medidas, evoluções, plantões e pendências. Segurança: quem abriu ou alterou cada área e quando.'],
  ['Quem vê', 'Somente pessoas com vínculo autorizado com o paciente. Familiares veem o que a equipe marcou para compartilhar. Quem administra a instituição ou a plataforma não vê informações de saúde.'],
  ['Relatos em texto', 'São processados pelo próprio Zelare, com regras fixas. Não enviamos o texto a serviços de inteligência artificial. O microfone do teclado pertence ao seu celular e segue as regras do fabricante.'],
  ['Seus direitos', 'O responsável pode ver, corrigir e baixar os dados a qualquer momento. A eliminação e os prazos de guarda de prontuários dependem de regras legais e serão descritos na versão final.'],
  ['Uso comercial', 'Não vendemos dados pessoais de saúde.']]} />; }
