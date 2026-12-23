# Requisitos, código e testes

Situação: **Feito** tem código e teste. **Parcial** funciona, mas falta parte do pedido. **Falta** não existe.
Testes: D = `domain.test.ts`, S = `security.test.ts`, E = `e2e/run.mjs`.

| Pedido | Situação | Código | Teste | O que falta |
|---|---|---|---|---|
| 5 Perfis e permissões | Feito | `permissions.ts`, `app.can` | D S E | Tela para ajustar permissão individual |
| 6 Perfil longitudinal | Parcial | `perfil` | E | Foto, exames, vacinas, internações, cirurgias em campos próprios, documentos, linha do tempo única |
| 6 Exportação | Feito | `/api/p/[id]/export` | E | |
| 7 Caderno, 14 tipos | Feito | `records.ts`, `caderno` | D S E | Local do registro |
| 7 Rotina e checklists | Feito | `care_tasks`, `executions` | S E | |
| 8 Indicadores | Parcial | `indicadores` | D E | IMC, ingestão somada, integração com aparelhos |
| 9 Medicamentos | Parcial | `prescriptions`, `medicamentos` | S E | Foto da receita, validade, conciliação, efeitos adversos em campo próprio |
| 10 Relato por voz | Parcial | `dictation.ts` | D E | Áudio e transcrição, retenção e custo |
| 11 Passagem de plantão | Feito | `buildHandoff`, `plantao` | S E | |
| 12 Portal da família | Parcial | `resumo` | S E | Fotos, mensagens, visitas, documentos, pagamentos, notificações |
| 13 Portal médico | Parcial | `evolucao`, `relatorio`, limites | S E | Mensagens, planos terapêuticos |
| 14 Enterprise | Parcial | `instituicao/[org]` | S E | Escalas, presença, estoque geral, fornecedores, alta, prontuário completo, painel de várias unidades |
| 15 Finance | Falta | | | Todo o módulo |
| 16 Prevent | Falta | Bloqueado por chave | S | Validação e direitos de uso primeiro |
| 17 Alertas e pendências | Parcial | `pendings` | S E | Prioridade validada, designação para outra pessoa, notificação |
| 17 Mudança do padrão habitual | Falta | Bloqueado por chave | S | Validação clínica |
| 18 Relatórios | Parcial | `relatorio` | E (abre e acessível) | Modelos nutricional, funcional e institucional. PDF sai pela impressão do navegador |
| 19 Integrações | Falta | | | Credenciais e contratos. Nenhuma é simulada |
| 20 Planos | Parcial | `plans`, `admin` | S | Cobrança, cupons, contratos, troca de plano, bloqueio por limite |
| 21 Administração global | Parcial | `admin` | S E | Cancelamento, conversão, suporte |
| 22 Aplicativo iOS e Android | Falta | | | API e app Expo |
| 23 Segurança e LGPD | Parcial | [SECURITY](SECURITY.md) | S E | Lista em SECURITY |
| 25 Identidade visual | Feito | `globals.css` | E | |
| 26 Site | Feito | `app/page.tsx` | E | |
| 28 Testes | Parcial | [TESTING](TESTING.md) | | Carga e invasão |
| 29 Documentação | Feito | `docs/` | | |
| Academy, Talent, Connect, Analytics | Falta | | | Módulos inteiros |
