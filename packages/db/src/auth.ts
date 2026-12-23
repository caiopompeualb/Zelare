import { createHash, createHmac, randomBytes, scrypt as _s, timingSafeEqual } from 'node:crypto';
import type { Db } from './client.ts';
const N = 2 ** 15, r = 8, p = 3;
const scrypt = (pw: string, salt: Buffer, n = N) => new Promise<Buffer>((ok, no) => _s(pw.normalize('NFKC'), salt, 32, { N: n, r, p, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `scrypt$${N}$${salt.toString('base64')}$${(await scrypt(pw, salt)).toString('base64')}`; }
export async function checkPassword(pw: string, h: string) { const [, n, salt, key] = h.split('$'); const k = Buffer.from(key!, 'base64'); return timingSafeEqual(k, await scrypt(pw, Buffer.from(salt!, 'base64'), Number(n))); }
let dummy: Promise<string> | undefined;

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newTotpSecret = () => Array.from(randomBytes(32), (b) => B32[b & 31]).join('');
export function totp(secret: string, step: number) {
  let bits = ''; for (const c of secret) bits += B32.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2))), msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key).update(msg).digest(), o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
export const totpStep = (now = Date.now()) => Math.floor(now / 30000);
/** Devolve o passo aceito ou null. `last` impede reutilizar o mesmo código. */
export const verifyTotp = (secret: string, code: string, last: number | null, now = Date.now()) => { const s = totpStep(now); return [s, s - 1, s + 1].find((x) => x > (last ?? 0) && totp(secret, x) === code) ?? null; };

export type User = { id: string; name: string; email: string; platform_admin: boolean; totp_enabled: boolean };
const DAYS = 7, IDLE_HOURS = 12;
export class AuthError extends Error {}
export function auth(db: Db) {
  const limit = async (keys: [string, number][]) => {
    const over = await db.system(async (q) => { await q("delete from login_attempts where at < now() - interval '1 day'"); for (const [k, max] of keys) if ((await q<{ n: number }>("select count(*)::int n from login_attempts where key=$1 and at > now() - interval '15 minutes'", [k]))[0]!.n >= max) return true; return false; });
    if (over) throw new AuthError('Muitas tentativas. Espere 15 minutos e tente de novo.');
  };
  const fail = (...keys: string[]) => db.system(async (q) => { for (const k of keys) await q('insert into login_attempts(key) values ($1)', [k]); });
  const open = async (userId: string, mfaOk: boolean, label: string) => { const t = newToken(); await db.system((q) => q(`insert into sessions(token_hash,user_id,expires_at,mfa_ok,label) values ($1,$2,now() + interval '${DAYS} days',$3,$4)`, [sha(t), userId, mfaOk, label.slice(0, 120)])); return t; };
  return {
    async register(name: string, email: string, pw: string, label = '', ip = '') {
      email = email.trim().toLowerCase(); name = name.trim();
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError('Confira seu nome e seu e-mail.');
      if (pw.length < 10 || pw.length > 200) throw new AuthError('A senha precisa ter pelo menos 10 caracteres.');
      await limit([[`reg:${ip}`, 10]]); await fail(`reg:${ip}`);
      const h = await hashPassword(pw);
      const u = await db.system((q) => q<{ id: string }>('insert into users(name,email,password_hash) values ($1,$2,$3) on conflict (email) do nothing returning id', [name, email, h]));
      if (!u[0]) throw new AuthError('Não foi possível criar a conta. Se você já tem uma, entre com seu e-mail.');
      return open(u[0].id, true, label);
    },
    async login(email: string, pw: string, label = '', ip = '') {
      email = email.trim().toLowerCase(); const a = `mail:${email}`, b = `ip:${ip}`;
      await limit([[a, 8], [b, 40]]);
      const u = (await db.system((q) => q('select id, password_hash, totp_enabled from users where email=$1 and disabled_at is null', [email])))[0];
      const good = await checkPassword(pw, u?.password_hash ?? (await (dummy ??= hashPassword(newToken()))));
      if (!u || !good) { await fail(a, b); throw new AuthError('E-mail ou senha incorretos.'); }
      return { token: await open(u.id, !u.totp_enabled, label), mfa: u.totp_enabled as boolean };
    },
    async session(token: string | undefined): Promise<{ user: User; mfaOk: boolean } | null> {
      if (!token) return null;
      const s = (await db.system((q) => q(`update sessions s set last_seen = now() from users u where s.token_hash=$1 and u.id=s.user_id and s.expires_at > now() and s.last_seen > now() - interval '${IDLE_HOURS} hours' and u.disabled_at is null
        returning s.mfa_ok, u.id, u.name, u.email, u.platform_admin, u.totp_enabled`, [sha(token)])))[0];
      return s ? { mfaOk: s.mfa_ok, user: { id: s.id, name: s.name, email: s.email, platform_admin: s.platform_admin, totp_enabled: s.totp_enabled } } : null;
    },
    async mfa(token: string, code: string) {
      const u = (await db.system((q) => q('select u.id, u.totp_secret, u.totp_last_step from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at > now()', [sha(token)])))[0];
      if (!u?.totp_secret) throw new AuthError('Entre novamente.');
      await limit([[`mfa:${u.id}`, 6]]);
      const step = verifyTotp(u.totp_secret, code.replace(/\D/g, ''), u.totp_last_step);
      const ok = step !== null && (await db.system((q) => q('update users set totp_last_step=$2 where id=$1 and coalesce(totp_last_step,0) < $2 returning id', [u.id, step]))).length;
      if (!ok) { await fail(`mfa:${u.id}`); throw new AuthError('Código incorreto ou já usado.'); }
      await db.system((q) => q('update sessions set mfa_ok=true where token_hash=$1', [sha(token)]));
    },
    async startTotp(userId: string) { const s = newTotpSecret(); const r = await db.system((q) => q('update users set totp_secret=$2 where id=$1 and not totp_enabled returning id', [userId, s])); if (!r[0]) throw new AuthError('A verificação em duas etapas já está ativa.'); return s; },
    async confirmTotp(userId: string, code: string, keep: string) {
      await limit([[`mfa:${userId}`, 6]]);
      const u = (await db.system((q) => q('select totp_secret from users where id=$1 and not totp_enabled', [userId])))[0], step = u?.totp_secret ? verifyTotp(u.totp_secret, code.replace(/\D/g, ''), null) : null;
      if (step === null) { await fail(`mfa:${userId}`); throw new AuthError('Código incorreto. Confira o horário do celular.'); }
      await db.system(async (q) => { await q('update users set totp_enabled=true, totp_last_step=$2 where id=$1', [userId, step]); await q('delete from sessions where user_id=$1 and token_hash<>$2', [userId, sha(keep)]); });
    },
    async changePassword(userId: string, old: string, pw: string, keep: string) {
      if (pw.length < 10 || pw.length > 200) throw new AuthError('A nova senha precisa ter pelo menos 10 caracteres.');
      await limit([[`pw:${userId}`, 6]]);
      const u = (await db.system((q) => q('select password_hash from users where id=$1', [userId])))[0];
      if (!u || !(await checkPassword(old, u.password_hash))) { await fail(`pw:${userId}`); throw new AuthError('Senha atual incorreta.'); }
      const h = await hashPassword(pw);
      await db.system(async (q) => { await q('update users set password_hash=$2 where id=$1', [userId, h]); await q('delete from sessions where user_id=$1 and token_hash<>$2', [userId, sha(keep)]); });
    },
    logout: (token: string) => db.system((q) => q('delete from sessions where token_hash=$1', [sha(token)])),
    logoutOthers: (userId: string, keep: string) => db.system((q) => q('delete from sessions where user_id=$1 and token_hash<>$2', [userId, sha(keep)])),
    sessions: (userId: string) => db.system((q) => q<{ label: string; last_seen: Date }>('select label, last_seen from sessions where user_id=$1 and expires_at > now() order by last_seen desc', [userId])),
    invite: async (token: string) => (await db.system((q) => q('select i.role, i.email, o.name org, u.name by_name, i.patient_id is not null as for_patient, exists(select 1 from users x where x.email=i.email) has_account from invites i join orgs o on o.id=i.org_id join users u on u.id=i.created_by where token_hash=$1 and accepted_at is null and expires_at > now()', [sha(token)])))[0] ?? null,
    async lead(d: { name: string; email: string; org: string; kind: string; message: string }, ip: string) { await limit([[`lead:${ip}`, 5]]); await fail(`lead:${ip}`); await db.system((q) => q('insert into leads(name,email,org,kind,message) values ($1,$2,$3,$4,$5)', [d.name, d.email, d.org, d.kind, d.message])); },
  };
}
