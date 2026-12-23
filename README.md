# Zelare

Inteligência que cuida. Plataforma de coordenação do cuidado em casa e em instituições.

**Situação:** versão 0.1, só para dados fictícios. Ainda não passou por validação clínica, jurídica nem teste de invasão. O que existe e o que falta está em [docs/TRACEABILITY.md](docs/TRACEABILITY.md).

## Rodar no computador

Precisa de Node 22 ou mais novo e pnpm 10.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

No Windows, sem instalar o pnpm: instale o [Node.js](https://nodejs.org), abra a pasta do projeto, digite `cmd` na barra de endereço do Explorador e rode `npx -y pnpm@10.18.0 install` e depois `npx -y pnpm@10.18.0 dev`.

Na primeira vez, o Zelare cria um PostgreSQL embutido em `.data/` com pessoas fictícias. As contas aparecem na tela de entrada. Para recomeçar do zero, pare o servidor e apague `.data/`.

## Usar um PostgreSQL próprio

```bash
cp .env.example .env   # e exporte DATABASE_URL no ambiente
pnpm db:migrate
pnpm db:seed           # opcional, só em banco vazio e fora de produção
```

## Conferir

```bash
pnpm typecheck
pnpm test                       # regras, permissões e isolamento
TEST_DATABASE_URL=... pnpm test # as mesmas provas em um PostgreSQL real (APAGA o banco indicado)
pnpm build && pnpm e2e          # jornadas no Chrome, com checagem de acessibilidade
```

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `packages/domain` | Permissões, tipos de registro, relato em registros, agenda. TypeScript puro, pronto para o app móvel |
| `packages/db` | Migrações, RLS, autenticação, dados fictícios e testes de segurança |
| `apps/web` | Site, aplicação e portais (Next.js) |
| `e2e` | Jornadas de ponta a ponta |
| `docs` | Documentação |
