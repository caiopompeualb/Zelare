# Arquitetura

Monólito modular em monorepo pnpm. Uma aplicação, um banco e limites claros entre pacotes. Serviços separados só quando houver carga ou equipe que justifique.

```
Navegador / futuro app
        |
apps/web (Next.js)  site, telas, ações de servidor
        |
packages/domain     regras puras, sem banco e sem rede
packages/db         acesso a dados, autenticação, migrações
        |
PostgreSQL          RLS, restrições, auditoria
```

## Caminho de uma requisição
1. `proxy.ts` cria o nonce da política de conteúdo e impede cache das áreas privadas.
2. A sessão é lida do cookie `httpOnly`. Só o hash do token fica no banco.
3. Cada operação abre uma transação, define `app.user_id` e troca para o papel `zelare_app`, sujeito a RLS.
4. O banco decide o que a pessoa vê e grava. A tela só esconde o que ela não poderia usar.

## Versões
Next.js 16.5.3, React 19.3.1, Tailwind 4.3.5, TypeScript 5.9.3, Vitest 5.1.2, PostgreSQL 16. Desenvolvimento usa PGlite 0.6.4, que é o PostgreSQL embutido.

## Aplicativo móvel
Ainda não existe. A regra de negócio já está em `packages/domain`, que não depende da web. Falta uma API HTTP documentada e autenticação por token para o Expo, porque hoje as telas usam ações de servidor.

## Produção: a decidir com aprovação
Banco gerenciado no Brasil, armazenamento de arquivos, fila de tarefas, envio de e-mail, observabilidade. Supabase é mais rápido para começar. AWS São Paulo dá mais controle. A aplicação usa só PostgreSQL padrão, então funciona em ambos.

## Limites conhecidos
- RLS avalia a permissão por linha. Teste de carga ainda não foi feito.
- PGlite aceita um único processo e não serve para produção.
- Não há funcionamento sem internet. Um erro de rede preserva o que foi digitado apenas enquanto a página está aberta.
