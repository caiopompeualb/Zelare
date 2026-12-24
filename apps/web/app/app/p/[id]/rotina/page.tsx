import { KINDS } from '@zelare/domain';
import { addTask, endTask } from '@/lib/actions';
import type { Task } from '@/lib/care';
import { openChart } from '@/lib/server';
import { Empty, Open, Section } from '@/ui/bits';
import { Form } from '@/ui/form';
export const metadata = { title: 'Rotina' };
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { p, data: tasks } = await openChart(id, 'plan.write', 'rotina', (q, p) => q<Task>('select * from care_tasks where patient_id=$1 and end_reason is null order by times[1]', [p.id]));
  return <Section title="Rotina planejada">{!tasks.length && <Empty>Nenhuma atividade ainda. Os remédios ficam na área própria.</Empty>}<ul className="rows">{tasks.map((t) => <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><b>{t.title}</b><span className="muted block">{t.times.join(', ')}. {t.weekdays?.length ? t.weekdays.map((d) => WD[d]).join(', ') : 'Todos os dias'}{t.nursing_only && '. Só enfermagem'}</span></span><Form action={endTask} label="Encerrar" btn="btn btn-2 btn-s" hidden={{ p: id, id: t.id }} /></li>)}</ul>
      <Open label="Adicionar atividade" className="mt-3"><Form action={addTask} label="Adicionar" hidden={{ p: id }}><label className="field">Atividade<input name="titulo" required maxLength={120} /></label><label className="field">Tipo de registro ligado (opcional)<select name="kind"><option value="">Nenhum</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label><label className="field">Horários<input name="horarios" placeholder="8h, 14h, 20h" required /></label><fieldset><legend className="mb-2 font-semibold">Dias (vazio = todos)</legend><div className="flex flex-wrap gap-2">{WD.map((d, i) => <label key={d} className="chip"><input type="checkbox" name="dias" value={i} />{d}</label>)}</div></fieldset><label className="field">Orientações<textarea name="instrucoes" /></label>{p.kind !== 'domicilio' && <label className="check"><input type="checkbox" name="enfermagem" /><span>Atividade privativa da enfermagem. Cuidadores não registram.</span></label>}</Form></Open></Section>;
}
