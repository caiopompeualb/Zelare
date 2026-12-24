import 'server-only';
import { cache } from 'react';
import { asMe, getPatient } from './server.ts';
/** Primeiros passos do cuidado em casa. Cada passo é concluído pelo que existe no banco, não por um clique. */
export const firstSteps = cache(async (id: string) => {
  const p = await getPatient(id);
  if (p.kind !== 'domicilio' || !p.perms.has('plan.write') || !p.perms.has('access.manage')) return null;
  const r = (await asMe((q, me) => q('select exists(select 1 from patient_clinical where patient_id=$1 and updated_by is not null) perfil, (exists(select 1 from care_tasks where patient_id=$1) or exists(select 1 from prescriptions where patient_id=$1)) rotina, exists(select 1 from care_records where patient_id=$1) registro, (exists(select 1 from patient_access where patient_id=$1 and user_id<>$2) or exists(select 1 from invites where patient_id=$1)) pessoas', [id, me.id])))[0]!;
  const n = p.name.split(' ')[0], b = `/app/p/${id}`;
  return [
    { done: r.perfil as boolean, title: `Conte quem é ${n}`, text: 'Alergias, preferências e um contato de emergência.', cta: 'Completar perfil', href: `${b}/perfil` },
    { done: r.rotina as boolean, title: 'Monte a rotina', text: 'Atividades do dia e medicamentos da receita.', cta: 'Adicionar atividade', href: `${b}/rotina` },
    { done: r.pessoas as boolean, title: 'Convide quem cuida junto', text: 'Cada pessoa vê só o que cabe ao papel dela.', cta: 'Convidar', href: `${b}/equipe` },
    { done: r.registro as boolean, title: 'Faça o primeiro registro', text: 'Toque no que aconteceu ou conte com suas palavras.', cta: 'Registrar', href: `${b}/registrar` },
  ];
});
