'use server';
import { revalidatePath } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import { auth, AuthError, newToken, sha, type Q, type User } from '@zelare/db';
import { canDelegateMeds, isTime, localDate, parseRecord, parseTimes, PATIENT_INVITE_ROLES, STAFF_ROLES, VITALS, zoned } from '@zelare/domain';
import { asMe, client, getDb, getPatient, needUser, setSession, token, type Patient } from './server.ts';
import { buildHandoff, day } from './care.ts';

export type State = { error?: string; ok?: string; link?: string; at?: number };
class Bad extends Error {}
const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? '').trim().slice(0, max);
const nil = (v: string) => v || null;
const MSG: Record<string, string> = { '42501': 'Você não tem permissão para fazer isso.', '23505': 'Isso já foi registrado. Atualize a página para ver.', '23503': 'O item não pertence a este paciente.', '22P02': 'Dados inválidos.', '22007': 'Data inválida.' };
async function run(fn: () => Promise<Omit<State, 'at'> | void>): Promise<State> {
  try { const r = (await fn()) ?? {}; revalidatePath('/app', 'layout'); return { ...r, at: Date.now() }; }
  catch (e: any) {
    unstable_rethrow(e);
    if (e instanceof AuthError || e instanceof Bad) return { error: e.message, at: Date.now() };
    if (e?.code === '23514') return { error: /violates|constraint/.test(e.message) ? 'Confira os campos e tente de novo.' : e.message[0].toUpperCase() + e.message.slice(1), at: Date.now() };
    if (MSG[e?.code]) return { error: MSG[e.code], at: Date.now() };
    console.error(JSON.stringify({ level: 'error', at: new Date().toISOString(), code: e?.code, msg: e?.code ? 'erro de banco' : String(e?.message).slice(0, 200) }));
    return { error: 'Não foi possível salvar. Nada foi registrado. Tente de novo.', at: Date.now() };
  }
}
const chart = (f: FormData, fn: (q: Q, p: Patient, me: User) => Promise<Omit<State, 'at'> | void>) => run(async () => { const p = await getPatient(s(f, 'p')); return asMe((q, me) => fn(q, p, me)); });
const safeNext = (n: string) => (/^\/(app|convite)(\/|$)[\w/-]*$/.test(n) ? n : '/app');

// ---- conta ----
export async function login(_: State, f: FormData) { return run(async () => { const c = await client(), r = await auth(await getDb()).login(s(f, 'email'), String(f.get('senha') ?? ''), c.ua, c.ip); await setSession(r.token); redirect(r.mfa ? `/entrar?codigo=1&next=${encodeURIComponent(safeNext(s(f, 'next')))}` : safeNext(s(f, 'next'))); }); }
export async function mfa(_: State, f: FormData) { return run(async () => { await auth(await getDb()).mfa(await token(), s(f, 'codigo')); redirect(safeNext(s(f, 'next'))); }); }
export async function register(_: State, f: FormData) { return run(async () => {
  if (f.get('aceite') !== 'on') throw new Bad('Confirme que leu os termos e o aviso de privacidade.');
  const c = await client(); await setSession(await auth(await getDb()).register(s(f, 'nome', 120), s(f, 'email', 200), String(f.get('senha') ?? ''), c.ua, c.ip)); const n = safeNext(s(f, 'next')); redirect(n === '/app' ? '/app/novo' : n); }); }
export async function logout() { await auth(await getDb()).logout(await token()); await setSession(''); redirect('/'); }
export async function logoutOthers(_: State) { return run(async () => { await auth(await getDb()).logoutOthers((await needUser()).id, await token()); return { ok: 'Outras sessões encerradas.' }; }); }
export async function changePassword(_: State, f: FormData) { return run(async () => { await auth(await getDb()).changePassword((await needUser()).id, String(f.get('atual') ?? ''), String(f.get('nova') ?? ''), await token()); return { ok: 'Senha alterada. As outras sessões foram encerradas.' }; }); }
export async function startTotp(_: State) { return run(async () => ({ link: await auth(await getDb()).startTotp((await needUser()).id) })); }
export async function confirmTotp(_: State, f: FormData) { return run(async () => { await auth(await getDb()).confirmTotp((await needUser()).id, s(f, 'codigo'), await token()); return { ok: 'Verificação em duas etapas ativada.' }; }); }
export async function lead(_: State, f: FormData) { return run(async () => {
  const d = { name: s(f, 'nome', 120), email: s(f, 'email', 200), org: s(f, 'instituicao', 160), kind: s(f, 'perfil', 40) || 'outro', message: s(f, 'mensagem', 1500) };
  if (d.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw new Bad('Confira seu nome e seu e-mail.');
  await auth(await getDb()).lead(d, (await client()).ip); return { ok: 'Pedido recebido. Nossa equipe vai responder pelo e-mail informado.' }; }); }

// ---- instituições e pacientes ----
export async function createOrg(_: State, f: FormData) { return run(async () => {
  const kind = s(f, 'tipo'), name = s(f, 'nome', 120); if (name.length < 2) throw new Bad('Informe o nome.');
  const to = await asMe(async (q) => {
    if (kind !== 'domicilio') return `/app/instituicao/${(await q('select app.create_institution($1,$2) id', [name, kind]))[0]!.id}`;
    const o = (await q('select app.create_home($1) id', [`Casa de ${name}`.slice(0, 120)]))[0]!.id;
    return `/app/p/${(await q('select app.admit($1,null,$2,$3,null) id', [o, name, nil(s(f, 'nascimento'))]))[0]!.id}/perfil`;
  }); revalidatePath('/app', 'layout'); redirect(to); }); }
export async function admit(_: State, f: FormData) { return run(async () => { const name = s(f, 'nome', 120); if (name.length < 2) throw new Bad('Informe o nome do residente.'); await asMe((q) => q('select app.admit($1,$2,$3,$4,$5)', [s(f, 'org'), nil(s(f, 'unidade')), name, nil(s(f, 'nascimento')), nil(s(f, 'quarto', 40))])); return { ok: `${name} foi cadastrado.` }; }); }
export async function addUnit(_: State, f: FormData) { return run(async () => { const beds = Number(s(f, 'leitos') || 0); if (!s(f, 'nome') || !Number.isInteger(beds) || beds < 0) throw new Bad('Informe o nome e o número de leitos.'); await asMe((q) => q('insert into units(org_id,name,beds) values ($1,$2,$3)', [s(f, 'org'), s(f, 'nome', 80), beds])); return { ok: 'Unidade criada.' }; }); }
export async function setMember(_: State, f: FormData) { return run(async () => { await asMe((q) => q('select app.set_member_active($1,$2)', [s(f, 'id'), s(f, 'ativo') === '1'])); return { ok: 'Vínculo atualizado.' }; }); }
async function invite(q: Q, me: User, f: FormData, org: string, patient: string | null, unit: string | null, roles: string[]): Promise<State> {
  const role = s(f, 'papel'), email = s(f, 'email', 200).toLowerCase(), t = newToken();
  if (!roles.includes(role)) throw new Bad('Escolha o papel da pessoa.'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Bad('Confira o e-mail.');
  await q("insert into invites(org_id,patient_id,unit_id,role,relation,email,token_hash,created_by,expires_at) values ($1,$2,$3,$4,$5,$6,$7,$8,now() + interval '7 days')", [org, patient, unit, role, nil(s(f, 'relacao', 60)), email, sha(t), me.id]);
  return { ok: 'Convite criado. Copie o link e envie você mesmo: ele vale 7 dias, só para esse e-mail, e não aparece de novo.', link: `/convite/${t}` };
}
export async function inviteStaff(_: State, f: FormData) { return run(() => asMe((q, me) => invite(q, me, f, s(f, 'org'), null, nil(s(f, 'unidade')), STAFF_ROLES))); }
export async function invitePerson(_: State, f: FormData) { return chart(f, (q, p, me) => invite(q, me, f, p.org_id, p.id, null, p.kind === 'domicilio' ? PATIENT_INVITE_ROLES.filter((r) => r !== 'responsavel') : ['familiar', 'paciente'])); }
export async function acceptInvite(_: State, f: FormData) { return run(async () => { const r = await asMe((q) => q('select app.accept_invite($1) p', [sha(s(f, 'token'))])); revalidatePath('/app', 'layout'); redirect(r[0]!.p ? `/app/p/${r[0]!.p}` : '/app'); }); }
export async function assign(_: State, f: FormData) { return chart(f, async (q, p) => { await q('select app.assign($1,$2)', [p.id, s(f, 'user')]); return { ok: 'Pessoa vinculada.' }; }); }
export async function revoke(_: State, f: FormData) { return chart(f, async (q) => { await q('select app.revoke($1)', [s(f, 'id')]); return { ok: 'Acesso encerrado.' }; }); }
export async function saveProfile(_: State, f: FormData) { return chart(f, async (q, p, me) => {
  const dep = s(f, 'dependence');
  if (s(f, 'nome').length < 2) throw new Bad('Informe o nome.');
  const a = await q('update patients set name=$2, birth=$3, room=$4 where id=$1 returning id', [p.id, s(f, 'nome', 120), nil(s(f, 'nascimento')), nil(s(f, 'quarto', 40))]); if (!a[0]) throw new Bad(MSG['42501']!);
  await q('update patient_clinical set dependence=$2, allergies=$3, conditions=$4, mobility=$5, cognition=$6, nutrition=$7, preferences=$8, directives=$9, emergency_contact=$10, updated_at=now(), updated_by=$11 where patient_id=$1', [p.id, ['I', 'II', 'III'].includes(dep) ? dep : null, ...['allergies', 'conditions', 'mobility', 'cognition', 'nutrition', 'preferences', 'directives', 'emergency_contact'].map((k) => nil(s(f, k))), me.id]);
  return { ok: 'Perfil salvo.' }; }); }

// ---- caderno ----
const when = (f: FormData, p: Patient) => { const w = s(f, 'quando'); if (!w) return new Date(); if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(w)) throw new Bad('Confira a data e a hora.'); const d = zoned(w.slice(0, 16), p.tz); if (+d > Date.now() + 6e5) throw new Bad('O horário não pode estar no futuro.'); return d; };
const UUID = /^[0-9a-f-]{36}$/;
export async function saveRecord(_: State, f: FormData) { const st = await chart(f, async (q, p, me) => {
  const r = parseRecord(s(f, 'kind'), Object.fromEntries(f), f.get('note')); if (!r.ok) throw new Bad(r.error);
  const old = nil(s(f, 'supersedes')), cid = s(f, 'client_id'); if (old && s(f, 'motivo').length < 3) throw new Bad('Explique por que está corrigindo.');
  const x = await q('insert into care_records(patient_id,kind,data,note,occurred_at,shared,author_id,supersedes,correction_reason,client_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (client_id) do nothing returning id', [p.id, r.value.kind, JSON.stringify(r.value.data), r.value.note, when(f, p), f.get('shared') === 'on', me.id, old, old ? s(f, 'motivo') : null, UUID.test(cid) ? cid : null]);
  const task = nil(s(f, 'task')), time = s(f, 'task_time');
  if (x[0] && task) { if (!(await day(q, p)).some((d) => d.id === task && d.time === time && d.kind === r.value.kind)) throw new Bad('Esta atividade não está mais na rotina de hoje.'); await q("insert into executions(patient_id,task_id,due_date,due_time,status,author_id) values ($1,$2,$3,$4,'feito',$5)", [p.id, task, localDate(p.tz), time, me.id]); }
  return { ok: x[0] ? (r.value.kind === 'intercorrencia' ? 'Intercorrência registrada e enviada para as pendências da equipe.' : 'Registro salvo.') : 'Esse registro já tinha sido salvo.' }; });
  // redirect lança exceção: dentro da transação, desfaria a gravação.
  if (st.ok && f.get('supersedes')) redirect(`/app/p/${s(f, 'p')}/caderno`);
  if (st.ok && f.get('task')) redirect(`/app/p/${s(f, 'p')}`);
  return st; }
export async function saveDrafts(_: State, f: FormData) { return chart(f, async (q, p, me) => {
  if (f.get('conferi') !== 'on') throw new Bad('Confira os registros antes de salvar.');
  let list: any; try { list = JSON.parse(s(f, 'drafts', 20000)); } catch { throw new Bad('Dados inválidos.'); }
  if (!Array.isArray(list) || !list.length || list.length > 20) throw new Bad('Escolha pelo menos um registro.');
  const at = when(f, p);
  for (const d of list) { const r = parseRecord(d.kind, d.data ?? {}, d.note); if (!r.ok) throw new Bad(r.error); await q("insert into care_records(patient_id,kind,data,note,occurred_at,shared,source,author_id,client_id) values ($1,$2,$3,$4,$5,$6,'relato',$7,$8) on conflict (client_id) do nothing", [p.id, r.value.kind, JSON.stringify(r.value.data), r.value.note, at, d.shared === true, me.id, UUID.test(d.id) ? d.id : null]); }
  return { ok: `${list.length} ${list.length === 1 ? 'registro salvo' : 'registros salvos'}.` }; }); }

// ---- rotina e medicamentos ----
const times = (f: FormData, need: boolean) => { const t = parseTimes(s(f, 'horarios')); if (!t || (need && !t.length)) throw new Bad('Confira os horários. Exemplo: 8h, 14h, 20h.'); return t; };
export async function addTask(_: State, f: FormData) { return chart(f, async (q, p, me) => { if (s(f, 'titulo').length < 2) throw new Bad('Informe a atividade.'); const wd = f.getAll('dias').map(Number).filter((n) => n >= 0 && n < 7); await q('insert into care_tasks(patient_id,title,kind,times,weekdays,instructions,nursing_only,starts_on,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [p.id, s(f, 'titulo', 120), nil(s(f, 'kind')), times(f, true), wd.length && wd.length < 7 ? wd : null, nil(s(f, 'instrucoes')), f.get('enfermagem') === 'on', localDate(p.tz), me.id]); return { ok: 'Atividade adicionada à rotina.' }; }); }
export async function endTask(_: State, f: FormData) { return chart(f, async (q, p) => { const r = await q("update care_tasks set ends_on=$3, end_reason='Encerrada' where id=$1 and patient_id=$2 returning id", [s(f, 'id'), p.id, localDate(p.tz)]); if (!r[0]) throw new Bad(MSG['42501']!); return { ok: 'Atividade encerrada.' }; }); }
export async function execute(_: State, f: FormData) { return chart(f, async (q, p, me) => {
  const type = s(f, 'type'), id = s(f, 'id'), time = nil(s(f, 'time')), status = s(f, 'status'), why = s(f, 'motivo', 300); if (!['feito', 'nao_feito'].includes(status)) throw new Bad('Escolha uma opção.'); if (status === 'nao_feito' && why.length < 3) throw new Bad('Conte por que não foi feito.');
  const today = localDate(p.tz);
  if (time) { if (!isTime(time) || s(f, 'date') !== today || !(await day(q, p, today)).some((d) => d.id === id && d.time === time)) throw new Bad('Este item não está mais na rotina de hoje. Atualize a página.'); }
  else if (type !== 'remedio') throw new Bad('Dados inválidos.');
  if (!time && why.length < 3) throw new Bad('Conte o motivo do uso.');
  await q(`insert into executions(patient_id,${type === 'remedio' ? 'rx_id' : 'task_id'},due_date,due_time,status,reason,author_id) values ($1,$2,$3,$4,$5,$6,$7)`, [p.id, id, today, time, status, nil(why), me.id]);
  return { ok: 'Registrado.' }; }); }
export async function voidExec(_: State, f: FormData) { return chart(f, async (q) => { await q('select app.void_execution($1,$2)', [s(f, 'id'), s(f, 'motivo', 300)]); return { ok: 'Registro anulado. O histórico foi mantido.' }; }); }
export async function addRx(_: State, f: FormData) { return chart(f, async (q, p, me) => {
  for (const [k, l] of [['nome', 'o medicamento e a concentração'], ['dose', 'a dose'], ['via', 'a via'], ['prescritor', 'quem prescreveu']] as const) if (!s(f, k)) throw new Bad(`Informe ${l}.`);
  if (f.get('conferi') !== 'on') throw new Bad('Confira os dados com a receita antes de salvar.');
  const n = (k: string) => { const v = s(f, k).replace(',', '.'); if (!v) return null; const x = Number(v); if (!Number.isFinite(x) || x < 0) throw new Bad('Confira as quantidades.'); return x; }, prn = f.get('sos') === 'on', ok = f.get('cuidador') === 'on' && canDelegateMeds(p.perms, p.kind);
  const dup = await q("select 1 from prescriptions where patient_id=$1 and end_reason is null and (ends_on is null or ends_on>=current_date) and lower(split_part(name,' ',1))=lower(split_part($2,' ',1))", [p.id, s(f, 'nome')]);
  if (dup[0] && f.get('repetido') !== 'on') throw new Bad('Já existe um medicamento ativo com nome parecido. Confira se não é duplicado e marque a confirmação para continuar.');
  await q('insert into prescriptions(patient_id,name,dose,route,times,instructions,prescriber,starts_on,ends_on,caregiver_ok,delegated_by,stock,per_dose,created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)', [p.id, s(f, 'nome', 120), s(f, 'dose', 80), s(f, 'via', 40), prn ? [] : times(f, true), nil(s(f, 'instrucoes', 500)), s(f, 'prescritor', 120), nil(s(f, 'inicio')) ?? localDate(p.tz), nil(s(f, 'fim')), ok, ok ? me.id : null, n('estoque'), n('por_dose') || 1, me.id]);
  return { ok: 'Medicamento cadastrado.' }; }); }
export async function updateRx(_: State, f: FormData) { return chart(f, async (q, p, me) => {
  const id = s(f, 'id'), op = s(f, 'op'); let r: unknown[] = [];
  if (op === 'encerrar') { if (s(f, 'motivo').length < 3) throw new Bad('Informe o motivo e quem orientou.'); r = await q('update prescriptions set ends_on=$3, end_reason=$4 where id=$1 and patient_id=$2 and end_reason is null returning id', [id, p.id, localDate(p.tz), s(f, 'motivo', 300)]); }
  if (op === 'estoque') { const v = Number(s(f, 'estoque').replace(',', '.')); if (!s(f, 'estoque') || !Number.isFinite(v) || v < 0) throw new Bad('Informe a quantidade contada.'); r = await q('update prescriptions set stock=$3 where id=$1 and patient_id=$2 returning id', [id, p.id, v]); }
  if (op === 'liberar') { const on = s(f, 'on') === '1'; r = await q('update prescriptions set caregiver_ok=$3, delegated_by=$4 where id=$1 and patient_id=$2 returning id', [id, p.id, on, on ? me.id : null]); }
  if (!r[0]) throw new Bad(MSG['42501']!); return { ok: 'Atualizado.' }; }); }

// ---- indicadores, evolução, plantão, pendências ----
export async function saveLimit(_: State, f: FormData) { return chart(f, async (q, p, me) => { const m = s(f, 'metric'), n = (k: string) => { const v = s(f, k).replace(',', '.'); if (!v) return null; if (!Number.isFinite(+v)) throw new Bad('Confira os valores.'); return +v; }; if (!VITALS.some((v) => v.key === m)) throw new Bad('Escolha a medida.'); await q('insert into vital_limits(patient_id,metric,min,max,set_by) values ($1,$2,$3,$4,$5) on conflict (patient_id,metric) do update set min=excluded.min,max=excluded.max,set_by=excluded.set_by,set_at=now()', [p.id, m, n('min'), n('max'), me.id]); return { ok: 'Limite salvo para este paciente.' }; }); }
export async function addNote(_: State, f: FormData) { return chart(f, async (q, p, me) => { if (s(f, 'texto', 8000).length < 3) throw new Bad('Escreva a evolução.'); await q('insert into notes(patient_id,author_id,author_role,body) values ($1,$2,$3,$4)', [p.id, me.id, p.role ?? 'outro_profissional', s(f, 'texto', 8000)]); return { ok: 'Evolução registrada.' }; }); }
export async function deliver(_: State, f: FormData) { return chart(f, async (q, p, me) => { const h = Number(s(f, 'horas')); if (![6, 8, 12, 24].includes(h)) throw new Bad('Escolha o período.'); if (f.get('conferi') !== 'on') throw new Bad('Confira o resumo antes de entregar.'); const to = new Date(), from = new Date(+to - h * 36e5); await q('insert into handoffs(patient_id,from_user,period_start,period_end,content,note) values ($1,$2,$3,$4,$5,$6)', [p.id, me.id, from, to, JSON.stringify(await buildHandoff(q, p, from, to)), s(f, 'nota')]); return { ok: 'Plantão entregue. Falta alguém confirmar o recebimento.' }; }); }
export async function receive(_: State, f: FormData) { return chart(f, async (q) => { await q('select app.receive_handoff($1)', [s(f, 'id')]); return { ok: 'Recebimento confirmado.' }; }); }
export async function addPending(_: State, f: FormData) { return chart(f, async (q, p, me) => { if (s(f, 'titulo').length < 3) throw new Bad('Descreva a pendência.'); const w = s(f, 'prazo'); await q('insert into pendings(patient_id,title,detail,due_at,created_by) values ($1,$2,$3,$4,$5)', [p.id, s(f, 'titulo', 160), s(f, 'detalhe'), w ? zoned(w.slice(0, 16), p.tz) : null, me.id]); return { ok: 'Pendência criada.' }; }); }
export async function ackPending(_: State, f: FormData) { return chart(f, async (q, p, me) => { const r = await q('update pendings set acked_by=$3, acked_at=now() where id=$1 and patient_id=$2 and acked_by is null returning id', [s(f, 'id'), p.id, me.id]); if (!r[0]) throw new Bad('Outra pessoa já assumiu.'); return { ok: 'Você assumiu esta pendência.' }; }); }
export async function closePending(_: State, f: FormData) { return chart(f, async (q, p, me) => { if (s(f, 'resolucao').length < 3) throw new Bad('Conte o que foi feito.'); const r = await q('update pendings set closed_by=$3, closed_at=now(), resolution=$4 where id=$1 and patient_id=$2 returning id', [s(f, 'id'), p.id, me.id, s(f, 'resolucao')]); if (!r[0]) throw new Bad(MSG['42501']!); return { ok: 'Pendência encerrada.' }; }); }

// ---- administração da plataforma ----
export async function savePlan(_: State, f: FormData) { return run(async () => { const v = Number(s(f, 'preco').replace(/\./g, '').replace(',', '.')), d = Number(s(f, 'teste')); if (!Number.isFinite(v) || v < 0 || !Number.isInteger(d)) throw new Bad('Confira os valores.'); const r = await asMe((q) => q('update plans set name=$2, price_cents=$3, trial_days=$4, active=$5 where code=$1 returning code', [s(f, 'code'), s(f, 'nome', 80), Math.round(v * 100), d, f.get('ativo') === 'on'])); if (!r[0]) throw new Bad(MSG['42501']!); return { ok: 'Plano salvo.' }; }); }
export async function toggleFlag(_: State, f: FormData) { return run(async () => { const r = await asMe((q) => q('update feature_flags set enabled=not enabled where key=$1 and blocked_reason is null returning key', [s(f, 'key')])); if (!r[0]) throw new Bad('Esta função está bloqueada.'); return { ok: 'Atualizado.' }; }); }
