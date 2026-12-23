import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auth, DEMO_PASSWORD, migrate, openDb, seed, sha, totp, totpStep, type Db, type Q } from '../src/index.ts';
let db: Db, id: Record<string, string>;
const as = <T>(u: string, fn: (q: Q) => Promise<T>) => db.asUser(id[u]!, fn);
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: '42501' });
beforeAll(async () => { db = await openDb(process.env.TEST_DATABASE_URL ?? 'memory://'); if (process.env.TEST_DATABASE_URL) await db.exec('drop schema if exists app cascade; drop schema public cascade; create schema public;'); await migrate(db, join(import.meta.dirname, '../migrations')); id = await seed(db); }, 60000);
afterAll(() => db.close());
const names = (u: string) => as(u, async (q) => (await q('select name from patients order by name')).map((r) => r.name));
const rec = (u: string, p: string, extra = '') => as(u, (q) => q(`insert into care_records(patient_id,kind,data,occurred_at,author_id) values ($1,'humor','{"estado":"alegre"}',now(),$2) returning id ${extra}`, [id[p], id[u]]));

describe('isolamento', () => {
  it('cada pessoa vê só os pacientes do seu vínculo', async () => {
    expect(await names('dono')).toEqual(['Helena Menezes', 'Osvaldo Pires', 'Teresa Vidal']); expect(await names('dono2')).toEqual(['José Amaral']);
    expect(await names('enf')).toEqual(['Helena Menezes', 'Osvaldo Pires']); expect(await names('cuid')).toEqual(['Helena Menezes', 'Osvaldo Pires']);
    expect(await names('fam')).toEqual(['Helena Menezes']); expect(await names('med')).toEqual(['Helena Menezes', 'Osvaldo Pires']); expect(await names('admin')).toEqual([]); expect(await names('resp')).toEqual(['Lúcia Ribeiro']);
  });
  it('nenhuma tabela clínica vaza entre instituições', async () => {
    for (const t of ['patient_clinical', 'care_records', 'care_tasks', 'prescriptions', 'executions', 'vital_limits', 'notes', 'handoffs', 'pendings', 'patient_access'])
      for (const u of ['dono2', 'admin', 'resp']) expect(await as(u, (q) => q(`select 1 from ${t} where patient_id in ($1,$2,$3)`, [id.helena, id.osvaldo, id.teresa])), `${u} em ${t}`).toEqual([]);
  });
  it('dono e administrador não veem conteúdo clínico', async () => { for (const t of ['patient_clinical', 'care_records', 'prescriptions', 'notes']) expect(await as('dono', (q) => q(`select 1 from ${t}`)), t).toEqual([]); });
  it('sem usuário definido, nada aparece', async () => expect(await db.asUser('', (q) => q('select 1 from patients'))).toEqual([]));
  it('ninguém lê senha, segredo ou sessão', async () => { for (const s of ['select password_hash from users', 'select totp_secret from users', 'select email from users', 'select * from sessions', 'select token_hash from invites']) await denied(as('dono', (q) => q(s))); });
  it('familiar só lê o que foi compartilhado', async () => {
    const r = await as('fam', (q) => q('select shared from care_records')); expect(r.length).toBe(4); expect(r.every((x) => x.shared)).toBe(true);
    for (const t of ['prescriptions', 'notes', 'pendings', 'patient_clinical', 'handoffs']) expect(await as('fam', (q) => q(`select 1 from ${t}`)), t).toEqual([]);
  });
});
describe('escrita', () => {
  it('não registra em paciente sem vínculo nem em nome de outro', async () => { await denied(rec('cuid', 'teresa')); await denied(rec('cuid', 'jose')); await denied(rec('fam', 'helena')); await denied(rec('dono', 'helena')); await denied(as('cuid', (q) => q("insert into care_records(patient_id,kind,occurred_at,author_id) values ($1,'humor',now(),$2)", [id.helena, id.tec]))); });
  it('registro não pode ser alterado nem apagado, só retificado com motivo', async () => {
    const r = (await rec('cuid', 'helena'))[0]!.id; await denied(as('cuid', (q) => q("update care_records set note='x' where id=$1", [r]))); await denied(as('rt', (q) => q('delete from care_records where id=$1', [r])));
    const fix = (why: string | null, p = 'helena', u = 'cuid') => as(u, (q) => q("insert into care_records(patient_id,kind,occurred_at,author_id,supersedes,correction_reason) values ($1,'humor',now(),$2,$3,$4)", [id[p], id[u], r, why]));
    await expect(fix(null)).rejects.toMatchObject({ code: '23514' }); await expect(fix('paciente trocado', 'osvaldo')).rejects.toThrow('outro paciente'); await fix('digitei errado'); await expect(fix('de novo')).rejects.toMatchObject({ code: '23505' });
  });
  it('não aceita registro no futuro', () => expect(as('cuid', (q) => q("insert into care_records(patient_id,kind,occurred_at,author_id) values ($1,'humor',now() + interval '1 day',$2)", [id.helena, id.cuid]))).rejects.toMatchObject({ code: '23514' }));
  it('intercorrência abre pendência, e só quem pode encerra, com providência', async () => {
    await as('cuid', (q) => q("insert into care_records(patient_id,kind,data,note,occurred_at,author_id) values ($1,'intercorrencia','{\"tipo\":\"queda\"}','Escorregou',now(),$2)", [id.helena, id.cuid]));
    const p = (await as('enf', (q) => q("select id from pendings where patient_id=$1 and detail='Escorregou'", [id.helena])))[0]!.id;
    expect(await as('cuid', (q) => q("update pendings set closed_at=now(), closed_by=$2, resolution='nada' where id=$1 returning id", [p, id.cuid]))).toEqual([]);
    await expect(as('enf', (q) => q('update pendings set closed_at=now(), closed_by=$2 where id=$1', [p, id.enf]))).rejects.toMatchObject({ code: '23514' });
    expect(await as('enf', (q) => q("update pendings set closed_at=now(), closed_by=$2, resolution='Avaliada, sem lesão' where id=$1 returning id", [p, id.enf]))).toHaveLength(1);
  });
});
describe('medicamentos', () => {
  const rx = (n: string) => as('rt', async (q) => (await q('select id, stock from prescriptions where name like $1', [n + '%']))[0]!);
  const give = (u: string, r: string, p: string, st = 'feito', why: string | null = null, t: string | null = '08:00') => as(u, (q) => q('insert into executions(patient_id,rx_id,due_date,due_time,status,reason,author_id) values ($1,$2,current_date,$3,$4,$5,$6) returning id', [id[p], r, t, st, why, id[u]]));
  it('cuidador só registra o que foi liberado', async () => { await denied(give('cuid', (await rx('Enoxa')).id, 'helena')); await denied(give('cuid', (await rx('AAS')).id, 'osvaldo')); });
  it('cuidador não libera, não prescreve e não define limite', async () => {
    await expect(as('cuid', (q) => q("update prescriptions set caregiver_ok=true where patient_id=$1 returning id", [id.osvaldo]))).resolves.toEqual([]);
    await denied(as('cuid', (q) => q("insert into prescriptions(patient_id,name,dose,route,prescriber,created_by) values ($1,'Teste','1','Oral','x',$2)", [id.helena, id.cuid]))); await denied(as('cuid', (q) => q("insert into vital_limits values ($1,'fc',1,2,$2)", [id.helena, id.cuid])));
  });
  it('não aceita a mesma dose duas vezes, baixa o estoque e devolve ao anular', async () => {
    const r = await rx('Losartana'), x = (await give('cuid', r.id, 'helena'))[0]!.id; expect((await rx('Losartana')).stock).toBe(r.stock - 1);
    await expect(give('tec', r.id, 'helena')).rejects.toMatchObject({ code: '23505' }); await denied(as('cuid2', (q) => q('select app.void_execution($1,$2)', [x, 'engano meu'])));
    await expect(as('cuid', (q) => q('select app.void_execution($1,$2)', [x, '']))).rejects.toMatchObject({ code: '23514' }); await as('cuid', (q) => q('select app.void_execution($1,$2)', [x, 'paciente recusou depois'])); expect((await rx('Losartana')).stock).toBe(r.stock);
    await expect(give('cuid', r.id, 'helena', 'nao_feito')).rejects.toMatchObject({ code: '23514' }); await give('cuid', r.id, 'helena', 'nao_feito', 'Recusou'); expect((await rx('Losartana')).stock).toBe(r.stock);
  });
  it('não aceita dose com o paciente trocado', async () => expect(give('tec', (await rx('AAS')).id, 'helena', 'feito', null, '12:00')).rejects.toMatchObject({ code: '23503' }));
  it('prescrição encerrada não recebe registro', async () => { const r = await rx('Enoxa'); await as('rt', (q) => q("update prescriptions set ends_on=current_date, end_reason='Suspensa' where id=$1", [r.id])); await expect(give('tec', r.id, 'helena', 'feito', null, '20:00')).rejects.toThrow('encerrada'); });
  it('na instituição ninguém de fora vira responsável', () => denied(as('rt', (q) => q("insert into invites(org_id,patient_id,role,email,token_hash,created_by,expires_at) values ($1,$2,'responsavel','x@y.test','z',$3,now() + interval '1 day')", [id.orgA, id.helena, id.rt]))));
  it('tarefa de enfermagem não é registrada por cuidador', async () => { const t = (await as('rt', (q) => q("select id from care_tasks where title='Curativo'")))[0]!.id, go = (u: string) => as(u, (q) => q("insert into executions(patient_id,task_id,due_date,due_time,status,author_id) values ($1,$2,current_date,'09:30','feito',$3)", [id.osvaldo, t, id[u]])); await denied(go('cuid')); await go('tec'); });
});
describe('vínculos', () => {
  it('desligar da equipe corta o acesso na hora', async () => {
    const m = (await as('dono', (q) => q('select id from memberships where user_id=$1', [id.cuid2])))[0]!.id; await denied(as('cuid', (q) => q('select app.set_member_active($1,false)', [m]))); await denied(as('dono2', (q) => q('select app.set_member_active($1,false)', [m])));
    expect(await names('cuid2')).toHaveLength(2); await as('dono', (q) => q('select app.set_member_active($1,false)', [m])); expect(await names('cuid2')).toEqual([]);
  });
  it('revogar corta o acesso; acesso vencido não vale', async () => {
    const a = (await as('rt', (q) => q("select id from patient_access where user_id=$1 and patient_id=$2", [id.med, id.osvaldo])))[0]!.id; await denied(as('cuid', (q) => q('select app.revoke($1)', [a]))); await as('rt', (q) => q('select app.revoke($1)', [a])); expect(await names('med')).toEqual(['Helena Menezes']);
    await db.system((q) => q("update patient_access set valid_until=now() - interval '1 minute' where user_id=$1", [id.med])); expect(await names('med')).toEqual([]);
  });
  it('restrição individual vence o papel', async () => { await db.system((q) => q("update patient_access set denied='{med.read}' where user_id=$1 and patient_id=$2", [id.tec, id.helena])); expect(await as('tec', (q) => q('select 1 from prescriptions where patient_id=$1', [id.helena]))).toEqual([]); });
  it('o domicílio não fica sem responsável', async () => { const a = (await as('resp', (q) => q("select id from patient_access where role='responsavel'")))[0]!.id; await expect(as('resp', (q) => q('select app.revoke($1)', [a]))).rejects.toMatchObject({ code: '23514' }); });
  it('convite só serve para o e-mail convidado e uma vez', async () => {
    const mk = (u: string, p: string | null, role: string, org: string, tok: string, mail = 'med@demo.zelare.test') => as(u, (q) => q("insert into invites(org_id,patient_id,role,email,token_hash,created_by,expires_at) values ($1,$2,$3,$4,$5,$6,now() + interval '7 days')", [id[org], p && id[p], role, mail, sha(tok), id[u]]));
    await denied(mk('cuid', 'helena', 'familiar', 'orgA', 'a')); await denied(mk('dono', null, 'proprietario', 'orgA', 'b')); await denied(mk('dono', null, 'enfermeiro', 'orgB', 'c')); await denied(mk('rt', 'helena', 'medico', 'orgA', 'd')); await denied(mk('rt', 'helena', 'familiar', 'orgB', 'e'));
    await mk('resp', 'lucia', 'medico', 'home', 'ok'); await denied(as('fam', (q) => q('select app.accept_invite($1)', [sha('ok')]))); await as('med', (q) => q('select app.accept_invite($1)', [sha('ok')])); expect(await names('med')).toEqual(['Lúcia Ribeiro']); await denied(as('med', (q) => q('select app.accept_invite($1)', [sha('ok')])));
  });
  it('ninguém se promove', async () => { for (const s of ["insert into memberships(org_id,user_id,role) values ($1,$2,'responsavel_tecnico')", "insert into patient_access(patient_id,user_id,role) values ($1,$2,'medico')"]) await denied(as('cuid', (q) => q(s, [id.orgA, id.cuid]))); await denied(as('cuid', (q) => q('update users set platform_admin=true'))); });
});
describe('plataforma e auditoria', () => {
  it('só o administrador global vê agregados e muda planos', async () => { await denied(as('dono', (q) => q('select * from app.platform_stats()'))); expect((await as('admin', (q) => q('select * from app.platform_stats()')))[0]!.patients).toBe(5); expect(await as('dono', (q) => q("update plans set price_cents=0 returning code"))).toEqual([]); expect(await as('admin', (q) => q("update plans set price_cents=5990 where code='home' returning code"))).toHaveLength(1); });
  it('função clínica bloqueada não pode ser ligada', () => expect(as('admin', (q) => q("update feature_flags set enabled=true where key='alerta_deterioracao'"))).rejects.toMatchObject({ code: '23514' }));
  it('toda escrita deixa trilha, que ninguém altera', async () => { await rec('cuid', 'osvaldo'); expect((await as('rt', (q) => q("select 1 from audit_log where user_id=$1 and patient_id=$2 and entity='care_records'", [id.cuid, id.osvaldo]))).length).toBeGreaterThan(0); expect(await as('cuid', (q) => q('select 1 from audit_log'))).toEqual([]); await denied(as('rt', (q) => q('delete from audit_log'))); });
});
describe('autenticação', () => {
  it('entra, expira e limita tentativas', async () => {
    const a = auth(db), { token } = await a.login('CUID@demo.zelare.test', DEMO_PASSWORD); expect((await a.session(token))!.user.name).toBe('Joana Freitas'); await db.system((q) => q("update sessions set last_seen=now() - interval '13 hours' where token_hash=$1", [sha(token)])); expect(await a.session(token)).toBeNull();
    for (let i = 0; i < 8; i++) await expect(a.login('fam@demo.zelare.test', 'errada')).rejects.toThrow('incorretos'); await expect(a.login('fam@demo.zelare.test', DEMO_PASSWORD)).rejects.toThrow('Muitas tentativas');
  }, 30000);
  it('calcula TOTP conforme a RFC 6238', () => expect(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1)).toBe('287082'));
  it('segunda etapa bloqueia a sessão e o código vale uma vez', async () => {
    const a = auth(db), t0 = (await a.login('rt@demo.zelare.test', DEMO_PASSWORD)).token, s = await a.startTotp(id.rt!), code = totp(s, totpStep()); await a.confirmTotp(id.rt!, code, t0);
    const r = await a.login('rt@demo.zelare.test', DEMO_PASSWORD); expect(r.mfa).toBe(true); expect((await a.session(r.token))!.mfaOk).toBe(false); await expect(a.mfa(r.token, code)).rejects.toThrow(); await a.mfa(r.token, totp(s, totpStep() + 1)); expect((await a.session(r.token))!.mfaOk).toBe(true);
  }, 30000);
});
