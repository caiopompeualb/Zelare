import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROLE_PERMISSIONS, ROLE_SCOPE, type Role } from '@zelare/domain';
import type { Db } from './client.ts';
export async function migrate(db: Db, dir: string) {
  await db.exec('create table if not exists _migrations (name text primary key, at timestamptz not null default now())');
  const done = new Set((await db.system((q) => q<{ name: string }>('select name from _migrations'))).map((r) => r.name));
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    await db.exec(`begin;\n${readFileSync(join(dir, f), 'utf8')}\ninsert into _migrations(name) values ('${f}');\ncommit;`).catch(async (e) => { await db.exec('rollback').catch(() => {}); throw e; });
  }
  // O mapa de permissões vem do pacote de domínio e é sincronizado a cada migração.
  await db.system(async (q) => {
    for (const r of Object.keys(ROLE_PERMISSIONS) as Role[]) await q('insert into roles values ($1,$2) on conflict (role) do update set scope = excluded.scope', [r, ROLE_SCOPE[r]]);
    await q('delete from role_permissions');
    for (const [r, ps] of Object.entries(ROLE_PERMISSIONS)) for (const p of ps) await q('insert into role_permissions values ($1,$2)', [r, p]);
  });
}
