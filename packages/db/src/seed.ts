import { hashPassword } from './auth.ts';
import type { Db } from './client.ts';
export const DEMO_PASSWORD = 'zelare-demo-2026';
/** Pessoas, instituições e registros fictícios. Recusa rodar em banco com usuários. */
export async function seed(db: Db) {
  const n = (await db.system((q) => q<{ n: number }>('select count(*)::int n from users')))[0]!.n;
  if (n) throw new Error('O banco já tem usuários. O seed só roda em banco vazio.');
  const h = await hashPassword(DEMO_PASSWORD), id: Record<string, string> = {};
  const people = { admin: 'Equipe Zelare', dono: 'Paulo Nogueira', rt: 'Renata Lopes', enf: 'Márcia Dias', tec: 'Tiago Reis', cuid: 'Joana Freitas', cuid2: 'Bruno Sales', med: 'Dra. Helena Couto', fam: 'Clara Menezes', resp: 'Ana Ribeiro', dono2: 'Sílvia Prado', cuid3: 'Rosa Lima' };
  await db.system(async (q) => {
    for (const [k, name] of Object.entries(people)) id[k] = (await q('insert into users(email,name,password_hash,platform_admin) values ($1,$2,$3,$4) returning id', [`${k}@demo.zelare.test`, name, h, k === 'admin']))[0]!.id;
    const org = async (name: string, kind: string, plan: string) => { const o = (await q('insert into orgs(name,kind) values ($1,$2) returning id', [name, kind]))[0]!.id; await q("insert into subscriptions(org_id,plan,trial_ends) values ($1,$2,now() + interval '14 days')", [o, plan]); return o as string; };
    const mem = async (o: string, u: string, role: string, unit: string | null = null) => (await q('insert into memberships(org_id,user_id,role,unit_id) values ($1,$2,$3,$4) returning id', [o, id[u], role, unit]))[0]!.id as string;
    const unit = async (o: string, name: string, beds: number) => (await q('insert into units(org_id,name,beds) values ($1,$2,$3) returning id', [o, name, beds]))[0]!.id as string;
    const pat = async (o: string, u: string | null, name: string, birth: string, room: string | null, c: Record<string, string>) => {
      const p = (await q('insert into patients(org_id,unit_id,name,birth,room,admitted_on) values ($1,$2,$3,$4,$5,current_date - 200) returning id', [o, u, name, birth, room]))[0]!.id as string;
      await q('insert into patient_clinical(patient_id,dependence,allergies,conditions,mobility,cognition,nutrition,preferences,emergency_contact) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [p, c.dep, c.al, c.co, c.mo, c.cg, c.nu, c.pr, c.em]); return p; };
    const acc = (p: string, u: string, role: string, m: string | null = null, rel: string | null = null) => q('insert into patient_access(patient_id,user_id,role,membership_id,relation) values ($1,$2,$3,$4,$5)', [p, id[u], role, m, rel]);
    const A = await org('Residencial Aurora', 'ilpi', 'enterprise'), B = await org('Casa Ipê', 'ilpi', 'enterprise'), H = await org('Casa da Dona Lúcia', 'domicilio', 'home');
    const u1 = await unit(A, 'Ala Jardim', 12), u2 = await unit(A, 'Ala Bosque', 10), b1 = await unit(B, 'Unidade única', 8);
    await mem(A, 'dono', 'proprietario'); await mem(A, 'rt', 'responsavel_tecnico'); await mem(A, 'enf', 'enfermeiro', u1);
    const mt = await mem(A, 'tec', 'tecnico_enfermagem'), mc = await mem(A, 'cuid', 'cuidador'), mc2 = await mem(A, 'cuid2', 'cuidador'), mm = await mem(A, 'med', 'medico'); await mem(B, 'dono2', 'proprietario');
    const mr = await mem(H, 'resp', 'responsavel');
    const base = { al: 'Nenhuma informada', cg: 'Orientada', nu: 'Dieta geral', em: 'Clara Menezes, filha, (11) 5550-0101' };
    const helena = await pat(A, u1, 'Helena Menezes', '1941-04-12', '4A', { ...base, dep: 'II', al: 'Dipirona', co: 'Hipertensão. Osteoartrose de joelhos.', mo: 'Caminha com andador', pr: 'Gosta de café logo cedo e de música antiga.' });
    const osvaldo = await pat(A, u1, 'Osvaldo Pires', '1938-09-30', '5B', { ...base, dep: 'III', co: 'Sequela de AVC à direita.', mo: 'Cadeira de rodas', cg: 'Esquecimentos frequentes', nu: 'Dieta pastosa', pr: 'Prefere banho à tarde.', em: 'Lívia Pires, neta, (11) 5550-0102' });
    const teresa = await pat(A, u2, 'Teresa Vidal', '1945-01-22', '11', { ...base, dep: 'I', co: 'Diabetes tipo 2.', mo: 'Independente', pr: 'Caminha no jardim às 7h.', em: 'Rui Vidal, filho, (11) 5550-0103' });
    const jose = await pat(B, b1, 'José Amaral', '1940-06-02', '2', { ...base, dep: 'II', co: 'Doença de Parkinson.', mo: 'Com auxílio', pr: '', em: 'Não informado' });
    const lucia = await pat(H, null, 'Lúcia Ribeiro', '1955-03-08', null, { ...base, dep: 'I', co: 'Hipertensão.', mo: 'Independente', pr: 'Novela às 18h.', em: 'Ana Ribeiro, filha, (85) 5550-0104' });
    await q('update patient_clinical set updated_by=$1 where patient_id = any($2)', [id.rt, [helena, osvaldo, teresa]]); await q('update patient_clinical set updated_by=$1 where patient_id=$2', [id.resp, lucia]);
    await acc(helena, 'cuid', 'cuidador', mc); await acc(osvaldo, 'cuid', 'cuidador', mc); await acc(teresa, 'cuid2', 'cuidador', mc2); await acc(helena, 'cuid2', 'cuidador', mc2);
    for (const p of [helena, osvaldo, teresa]) await acc(p, 'tec', 'tecnico_enfermagem', mt); await acc(helena, 'med', 'medico', mm); await acc(osvaldo, 'med', 'medico', mm);
    await acc(helena, 'fam', 'familiar', null, 'Filha'); await acc(lucia, 'resp', 'responsavel', mr, 'Filha'); await acc(lucia, 'cuid3', 'cuidador');
    const task = (p: string, by: string, t: string, kind: string | null, times: string[], ins = '', nurse = false) => q("insert into care_tasks(patient_id,title,kind,times,instructions,nursing_only,created_by,starts_on) values ($1,$2,$3,$4,$5,$6,$7,current_date - 30)", [p, t, kind, times, ins, nurse, id[by]]);
    await task(helena, 'enf', 'Café da manhã', 'alimentacao', ['07:30']); await task(helena, 'enf', 'Banho', 'higiene', ['09:00'], 'Usar a barra de apoio.'); await task(helena, 'enf', 'Caminhada no corredor', 'mobilidade', ['10:30', '16:00'], 'Com andador, ao lado dela.'); await task(helena, 'enf', 'Medir pressão', 'sinais', ['08:00']);
    await task(osvaldo, 'enf', 'Mudança de posição', 'decubito', ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00']); await task(osvaldo, 'enf', 'Curativo', null, ['09:30'], 'Conforme orientação da enfermagem.', true); await task(osvaldo, 'enf', 'Banho', 'higiene', ['15:00']);
    await task(lucia, 'resp', 'Medir pressão', 'sinais', ['08:00']); await task(teresa, 'enf', 'Glicemia', 'sinais', ['07:00'], '', true);
    const rx = (p: string, by: string, name: string, dose: string, times: string[], stock: number, ok = false, route = 'Oral') => q("insert into prescriptions(patient_id,name,dose,route,times,prescriber,stock,caregiver_ok,delegated_by,created_by,starts_on) values ($1,$2,$3,$4,$5,'Dra. Helena Couto (fictícia)',$6,$7,$8,$9,current_date - 30)", [p, name, dose, route, times, stock, ok, ok ? id[by] : null, id[by]]);
    await rx(helena, 'enf', 'Losartana 50 mg', '1 comprimido', ['08:00'], 6, true); await rx(helena, 'enf', 'Enoxaparina 40 mg', '1 seringa', ['20:00'], 14, false, 'Subcutânea'); await rx(osvaldo, 'enf', 'AAS 100 mg', '1 comprimido', ['12:00'], 28); await rx(lucia, 'resp', 'Anlodipino 5 mg', '1 comprimido', ['08:00'], 22, true);
    const rec = (p: string, by: string, kind: string, data: object, ago: number, note = '', shared = false) => q("insert into care_records(patient_id,author_id,kind,data,note,occurred_at,created_at,shared) values ($1,$2,$3,$4,$5,now() - make_interval(mins => $6),now() - make_interval(mins => $6),$7)", [p, id[by], kind, JSON.stringify(data), note, ago, shared]);
    const D = 1440;
    for (const [i, a, b] of [[12, 138, 82], [10, 134, 80], [8, 141, 84], [6, 132, 78], [4, 129, 77], [2, 131, 79], [1, 128, 76]] as const) await rec(helena, 'tec', 'sinais', { pas: a, pad: b, fc: 70 + (i % 5) }, i * D);
    for (const [i, kg] of [[60, 58.9], [30, 58.4], [3, 58.1]] as const) await rec(helena, 'tec', 'sinais', { peso: kg }, i * D);
    await rec(helena, 'cuid', 'sono', { qualidade: 'bem' }, 200, '', true); await rec(helena, 'cuid', 'alimentacao', { refeicao: 'cafe', aceitacao: 'maior_parte' }, 170, '', true); await rec(helena, 'cuid', 'humor', { estado: 'alegre' }, 120, 'Cantou durante o café.', true); await rec(helena, 'cuid', 'mobilidade', { tipo: 'caminhou_auxilio' }, 60, '', true);
    await rec(osvaldo, 'cuid', 'alimentacao', { refeicao: 'cafe', aceitacao: 'pouco' }, 180); await rec(osvaldo, 'cuid', 'intercorrencia', { tipo: 'lesao_pele' }, 90, 'Vermelhidão no calcanhar direito, vista na mudança de posição.');
    await rec(jose, 'dono2', 'humor', { estado: 'tranquilo' }, 60); await rec(lucia, 'cuid3', 'sinais', { pas: 130, pad: 82 }, D);
    await q('insert into vital_limits(patient_id,metric,min,max,set_by) values ($1,$2,$3,$4,$5)', [helena, 'pas', 100, 140, id.med]);
    await q("insert into notes(patient_id,author_id,author_role,body) values ($1,$2,'medico','Paciente estável na visita. Manter medicações em uso e rever medidas de pressão em 30 dias. (Texto fictício de demonstração.)')", [helena, id.med]);
    Object.assign(id, { orgA: A, orgB: B, home: H, helena, osvaldo, teresa, jose, lucia, u1, u2 });
  });
  return id;
}
