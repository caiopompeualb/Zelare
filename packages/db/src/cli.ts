import { join } from 'node:path';
import { DEMO_PASSWORD, migrate, openDb, seed } from './index.ts';
const db = await openDb(process.env.DATABASE_URL ?? join(import.meta.dirname, '../../../.data/pg'));
await migrate(db, join(import.meta.dirname, '../migrations'));
console.log('Banco atualizado.');
if (process.argv[2] === 'seed') {
  if (process.env.NODE_ENV === 'production') throw new Error('Dados de demonstração não rodam em produção.');
  await seed(db); console.log(`Dados fictícios criados. Senha das contas de demonstração: ${DEMO_PASSWORD}`);
}
await db.close();
