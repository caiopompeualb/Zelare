# Segurança e privacidade

## Implementado
| Controle | Onde |
|---|---|
| RLS em todas as tabelas, com 29 testes | `001_base.sql`, `security.test.ts` |
| Papéis administrativos sem acesso clínico | `permissions.ts` |
| Permissão por paciente, com validade, restrição individual e corte imediato | `patient_access`, `app.can` |
| Senha com scrypt, limite de tentativas, sessão expira em 12 h sem uso ou 7 dias | `auth.ts` |
| Verificação em duas etapas (TOTP), com código de uso único | `auth.ts` |
| Convite por e-mail exato, 7 dias, uso único, só o hash guardado | `app.accept_invite` |
| Trilha de quem leu e escreveu, sem conteúdo clínico | `audit_log` |
| Política de conteúdo com nonce, sem recurso de terceiros | `proxy.ts` |
| Erros no log sem dados do paciente | `lib/actions.ts` |
| Exportação completa | `/api/p/[id]/export` |

## Falta antes de dados reais
1. Conexão de produção com usuário próprio do banco, sem ser dono das tabelas. Autenticação em conexão separada.
2. Criptografar o segredo da verificação em duas etapas. Hoje ele fica legível para quem acessa o banco como dono.
3. Recuperação de senha, que depende de um serviço de e-mail.
4. Exigir a segunda etapa para liderança assistencial. Hoje é obrigatória só no painel da plataforma, fora da demonstração.
5. Eliminação de conta e prazos de guarda, conforme parecer jurídico.
6. Registro de consentimento e de representante legal.
7. Backup, teste de restauração e plano de recuperação.
8. Plano de resposta a incidentes e contato com a ANPD.
9. Teste de invasão por empresa independente e teste de carga.
10. Relatório de impacto, encarregado, contratos com operadores e regras de transferência internacional (Res. CD/ANPD 19/2024).
11. O limite por endereço de rede usa o último item de `X-Forwarded-For`. Confirmar com o provedor de hospedagem.

## Dados fictícios
O seed recusa banco com usuários e recusa produção. Dados reais não podem entrar em desenvolvimento, teste ou demonstração.
