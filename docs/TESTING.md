# Testes

| Tipo | Comando | O que prova |
|---|---|---|
| Regras | `pnpm test` | Relato, validação, agenda, fuso, mapa de permissões (21 testes) |
| Segurança do banco | `pnpm test` | Isolamento, autorização, dose dupla, convites, auditoria, senha e segunda etapa (29 testes) |
| Mesmo conjunto em PostgreSQL 16 | `TEST_DATABASE_URL=... pnpm test` | Que o banco embutido não esconde diferença |
| Jornadas | `pnpm build && pnpm e2e` | Cuidadora, técnico, enfermeira, médica, familiar, dono, plataforma e conta nova no Chrome |
| Acessibilidade | dentro de `pnpm e2e` | axe WCAG 2.2 AA e ausência de rolagem lateral em 20 telas |

`TEST_DATABASE_URL` apaga o conteúdo do banco indicado.

## Ainda não existe
Teste de carga, teste de invasão, teste em Safari e Firefox, teste com leitor de tela, medição do erro do relato com frases reais autorizadas. A CI está escrita, mas nunca rodou, porque o repositório ainda não está no GitHub.
