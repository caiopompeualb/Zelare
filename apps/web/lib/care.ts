import 'server-only';
import type { Q } from '@zelare/db';
import { describe, dueOn, kindOf, localDate, localTime, zoned } from '@zelare/domain';
import type { Patient } from './server.ts';
export type Rec = { id: string; kind: string; data: Record<string, any>; note: string; occurred_at: Date; created_at: Date; author: string; author_id: string; shared: boolean; source: string; supersedes: string | null; correction_reason: string | null; replaced: boolean };
const REC = `select r.id,r.kind,r.data,r.note,r.occurred_at,r.created_at,r.author_id,r.shared,r.source,r.supersedes,r.correction_reason,coalesce(u.name,'Equipe') author, exists(select 1 from care_records x where x.supersedes=r.id) replaced from care_records r left join users u on u.id=r.author_id`;
/** `withReplaced` inclui as versões antigas, para mostrar o histórico de retificação. */
export const records = (q: Q, p: string, from: Date, to: Date, o: { kind?: string; withReplaced?: boolean } = {}) =>
  q<Rec>(`${REC} where r.patient_id=$1 and r.occurred_at>=$2 and r.occurred_at<$3 and ($4::text is null or r.kind=$4) and ($5 or not exists(select 1 from care_records x where x.supersedes=r.id)) order by r.occurred_at desc limit 1000`, [p, from, to, o.kind ?? null, o.withReplaced ?? false]);
export const record = async (q: Q, id: string) => (await q<Rec>(`${REC} where r.id=$1`, [id]))[0];
export const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);

export type Rx = { id: string; name: string; dose: string; route: string; times: string[]; instructions: string | null; prescriber: string; starts_on: string; ends_on: string | null; end_reason: string | null; caregiver_ok: boolean; stock: number | null; per_dose: number };
export type Task = { id: string; title: string; kind: string | null; times: string[]; weekdays: number[] | null; instructions: string | null; nursing_only: boolean; starts_on: string; ends_on: string | null; end_reason: string | null };
export type Exec = { id: string; task_id: string | null; rx_id: string | null; due_time: string | null; status: string; reason: string | null; done_at: Date; author_id: string; author: string };
export type Due = { key: string; type: 'tarefa' | 'remedio'; id: string; time: string; title: string; detail: string; kind: string | null; nursing: boolean; allowed: boolean; late: boolean; exec: Exec | null };
export async function day(q: Q, p: Patient, date = localDate(p.tz)): Promise<Due[]> {
  const tasks = await q<Task>('select * from care_tasks where patient_id=$1 and starts_on<=$2 and (ends_on is null or ends_on>=$2)', [p.id, date]);
  const rx = await q<Rx>('select * from prescriptions where patient_id=$1 and starts_on<=$2 and (ends_on is null or ends_on>=$2)', [p.id, date]);
  const ex = await q<Exec>("select e.*, coalesce(u.name,'Equipe') author from executions e left join users u on u.id=e.author_id where e.patient_id=$1 and e.due_date=$2 and e.voided_at is null", [p.id, date]);
  const now = localTime(p.tz), today = localDate(p.tz), late = (t: string) => date < today || (date === today && t < now);
  const has = (k: any) => p.perms.has(k), free = has('med.administer') || has('med.delegate') || (p.kind === 'domicilio' && has('med.write'));
  const a = dueOn(tasks, date).map(({ item: t, time }): Due => ({ key: `t${t.id}${time}`, type: 'tarefa', id: t.id, time: time!, title: t.title, detail: t.instructions ?? '', kind: t.kind, nursing: t.nursing_only, allowed: has('record.write') && (!t.nursing_only || has('med.administer')), late: late(time!), exec: ex.find((e) => e.task_id === t.id && e.due_time === time) ?? null, ...(t.end_reason ? { ended: true } : {}) }));
  const b = dueOn(rx, date).map(({ item: r, time }): Due => ({ key: `r${r.id}${time}`, type: 'remedio', id: r.id, time: time!, title: r.name, detail: [r.dose, r.route.toLowerCase(), r.instructions].filter(Boolean).join(', '), kind: null, nursing: !r.caregiver_ok, allowed: free || (has('med.assist') && r.caregiver_ok), late: late(time!), exec: ex.find((e) => e.rx_id === r.id && e.due_time === time) ?? null, ...(r.end_reason ? { ended: true } : {}) }));
  // Item encerrado hoje some da lista de pendentes, mas o que já foi registrado continua visível.
  return [...a, ...b].filter((d) => d.exec || !(d as any).ended).sort((x, y) => x.time.localeCompare(y.time) || x.title.localeCompare(y.title));
}
export const text = (r: Pick<Rec, 'kind' | 'data' | 'note'>) => [describe(r.kind, r.data), r.note].filter(Boolean).join('. ');

export type Handoff = { records: { at: string; kind: string; text: string; author: string }[]; incidents: { at: string; text: string; author: string }[]; done: string[]; notDone: string[]; missing: string[]; next: string[]; pendings: string[]; noRecord: string[] };
export async function buildHandoff(q: Q, p: Patient, from: Date, to: Date): Promise<Handoff> {
  const rs = (await records(q, p.id, from, to)).reverse(), at = (d: Date) => `${localDate(p.tz, d).slice(8)}/${localDate(p.tz, d).slice(5, 7)} ${localTime(p.tz, d)}`;
  const dates = [...new Set([localDate(p.tz, from), localDate(p.tz, to)])], due: Due[] = [], stamp = (d: string, t: string) => zoned(`${d}T${t}`, p.tz);
  const next: string[] = [];
  for (const d of dates) for (const x of await day(q, p, d)) { const s = stamp(d, x.time); if ((s >= from && s < to) || (x.exec && x.exec.done_at >= from && x.exec.done_at < to)) due.push(x); else if (s >= to && !x.exec) next.push(`${x.time} ${x.title}${x.detail ? ' (' + x.detail + ')' : ''}`); }
  const label = (x: Due) => `${x.time} ${x.title}`;
  const pend = await q('select title, detail from pendings where patient_id=$1 and closed_at is null order by created_at', [p.id]);
  return {
    records: rs.filter((r) => r.kind !== 'intercorrencia').map((r) => ({ at: at(r.occurred_at), kind: kindOf(r.kind).label, text: text(r), author: r.author })),
    incidents: rs.filter((r) => r.kind === 'intercorrencia').map((r) => ({ at: at(r.occurred_at), text: text(r), author: r.author })),
    done: due.filter((x) => x.exec?.status === 'feito').map((x) => `${label(x)} (${x.exec!.author}, ${localTime(p.tz, x.exec!.done_at)})`),
    notDone: due.filter((x) => x.exec?.status === 'nao_feito').map((x) => `${label(x)}: ${x.exec!.reason}`),
    missing: due.filter((x) => !x.exec).map(label), next, pendings: pend.map((x) => [x.title, x.detail].filter(Boolean).join(': ')),
    noRecord: ['alimentacao', 'hidratacao', 'eliminacao', 'sono', 'sinais'].filter((k) => !rs.some((r) => r.kind === k)).map((k) => kindOf(k).label),
  };
}
