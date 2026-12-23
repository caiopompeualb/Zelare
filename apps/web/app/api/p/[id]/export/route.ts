import { asMe, current, getPatient } from '@/lib/server';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await current())?.mfaOk) return Response.json({ error: 'Entre na sua conta.' }, { status: 401 });
  const p = await getPatient((await params).id);
  if (!p.perms.has('patient.export')) return Response.json({ error: 'Sem permissão.' }, { status: 403 });
  const out = await asMe(async (q) => {
    await q("select app.log('exportacao','prontuario',null,$1)", [p.id]);
    const r: Record<string, unknown> = { formato: 'zelare/1', gerado_em: new Date().toISOString(), paciente: (await q('select * from patients where id=$1', [p.id]))[0] };
    for (const t of ['patient_clinical', 'care_records', 'care_tasks', 'prescriptions', 'executions', 'vital_limits', 'notes', 'handoffs', 'pendings']) r[t] = await q(`select * from ${t} where patient_id=$1`, [p.id]);
    return r;
  });
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="zelare-${p.id.slice(0, 8)}.json"`, 'Cache-Control': 'private, no-store' } });
}
