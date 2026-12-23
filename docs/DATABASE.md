# Banco de dados

Fonte: `packages/db/migrations/001_base.sql`. O mapa de permissões vem de `packages/domain/src/permissions.ts` e é sincronizado em cada migração.

| Grupo | Tabelas |
|---|---|
| Identidade | `users`, `sessions`, `login_attempts` |
| Instituição | `orgs`, `units`, `memberships`, `invites` |
| Permissão | `roles`, `role_permissions`, `patient_access` |
| Paciente | `patients` (identificação), `patient_clinical` (saúde) |
| Cuidado | `care_tasks`, `care_records`, `executions`, `vital_limits`, `notes`, `handoffs`, `pendings` |
| Medicamentos | `prescriptions`, `executions` |
| Plataforma | `plans`, `subscriptions`, `feature_flags`, `leads`, `audit_log` |

## Garantias feitas pelo próprio banco
- A mesma dose ou atividade não pode ser registrada duas vezes, mesmo por dois aparelhos ao mesmo tempo.
- Uma dose não pode apontar para paciente diferente do da receita.
- Registro de cuidado não tem `UPDATE` nem `DELETE`. A correção cria outro registro, com motivo.
- Não realizado, anulado e pendência encerrada exigem texto.
- Receita encerrada não recebe registro.
- O estoque baixa no registro e volta na anulação.
- Quem entrega o plantão não pode recebê-lo.
- Função com bloqueio clínico não pode ser ligada.

## Mudanças
Migrações são arquivos numerados e nunca se altera uma já aplicada em ambiente com dados. Cada nova tabela com dado de paciente precisa de RLS, política e caso no teste de isolamento.
