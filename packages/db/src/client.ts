import type { Pool as PgPool } from 'pg';
export type Q = <T = Record<string, any>>(sql: string, params?: unknown[]) => Promise<T[]>;
export interface Db { /** Executa como dono do banco. Só autenticação, migração e seed. */ system<T>(fn: (q: Q) => Promise<T>): Promise<T>; /** Executa como o usuário, com RLS. */ asUser<T>(userId: string, fn: (q: Q) => Promise<T>): Promise<T>; exec(sql: string): Promise<void>; close(): Promise<void>; }
const asApp = async (q: Q, userId: string) => { await q("select set_config('app.user_id', $1, true)", [userId]); await q('set local role zelare_app'); };

export async function openDb(url: string): Promise<Db> {
  if (/^postgres(ql)?:/.test(url)) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(1082, (v) => v); pg.types.setTypeParser(1700, Number); pg.types.setTypeParser(20, Number);
    const pool: PgPool = new pg.Pool({ connectionString: url, max: 10 });
    const tx = async <T>(fn: (q: Q) => Promise<T>) => {
      const c = await pool.connect(); let bad: Error | undefined;
      const q: Q = async (s, p) => (await c.query(s, p as any[])).rows as any;
      try { await c.query('begin'); const r = await fn(q); await c.query('commit'); return r; }
      catch (e) { await c.query('rollback').catch((x) => { bad = x; }); throw e; } finally { c.release(bad); }
    };
    return { system: tx, asUser: (u, fn) => tx(async (q) => { await asApp(q, u); return fn(q); }), exec: async (s) => { await pool.query(s); }, close: () => pool.end() };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  if (url !== 'memory://') { const { mkdirSync } = await import('node:fs'); const { dirname } = await import('node:path'); mkdirSync(dirname(url), { recursive: true }); }
  const lite = await PGlite.create(url, { parsers: { 1082: (v: string) => v, 1700: Number, 20: Number } });
  const tx = <T>(fn: (q: Q) => Promise<T>) => lite.transaction(async (t) => fn(async (s, p) => (await t.query(s, p as any[])).rows as any)) as Promise<T>;
  return { system: tx, asUser: (u, fn) => tx(async (q) => { await asApp(q, u); return fn(q); }), exec: async (s) => { await lite.exec(s); }, close: () => lite.close() };
}
