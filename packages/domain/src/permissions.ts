/** Fonte única do mapa de permissões. A migração do banco é gerada a partir daqui (ver packages/db/src/migrate.ts). */
export const PERMISSIONS = {
  'patient.identify': 'Ver identificação e localização do paciente',
  'patient.read': 'Ver perfil clínico',
  'patient.write': 'Editar cadastro e perfil clínico',
  'record.read': 'Ver o caderno de cuidados completo',
  'record.write': 'Registrar cuidados, sinais e intercorrências',
  'plan.write': 'Criar e alterar rotinas do plano de cuidados',
  'med.read': 'Ver medicamentos e administrações',
  'med.write': 'Cadastrar ou encerrar prescrição vigente a partir da receita',
  'med.assist': 'Registrar medicamentos liberados para cuidador',
  'med.administer': 'Registrar administração de qualquer medicamento',
  'med.delegate': 'Liberar um medicamento para registro por cuidador',
  'limits.write': 'Definir limites individuais de sinais vitais',
  'note.read': 'Ver evoluções profissionais',
  'note.write': 'Escrever evolução profissional',
  'handoff.read': 'Ver passagens de plantão',
  'handoff.write': 'Entregar e receber plantão',
  'pending.manage': 'Assumir e encerrar pendências',
  'family.read': 'Ver o resumo compartilhado com a família',
  'access.manage': 'Convidar pessoas e revogar acessos ao paciente',
  'patient.export': 'Exportar os dados do paciente',
} as const;
export type Permission = keyof typeof PERMISSIONS;

export const ROLES = {
  proprietario: 'Proprietário da instituição',
  admin_institucional: 'Administrador institucional',
  responsavel_tecnico: 'Responsável técnico',
  coordenador: 'Coordenador assistencial',
  medico: 'Médico',
  enfermeiro: 'Enfermeiro',
  tecnico_enfermagem: 'Técnico de enfermagem',
  cuidador: 'Cuidador',
  nutricionista: 'Nutricionista',
  fisioterapeuta: 'Fisioterapeuta',
  outro_profissional: 'Outro profissional',
  responsavel: 'Responsável pelo cuidado',
  familiar: 'Familiar',
  paciente: 'Paciente',
} as const;
export type Role = keyof typeof ROLES;

/** `org`: vale para todos os pacientes da instituição (ou da unidade do vínculo). `patient`: exige vínculo com cada paciente. */
export const ROLE_SCOPE: Record<Role, 'org' | 'patient'> = {
  proprietario: 'org', admin_institucional: 'org', responsavel_tecnico: 'org', coordenador: 'org', enfermeiro: 'org',
  medico: 'patient', tecnico_enfermagem: 'patient', cuidador: 'patient', nutricionista: 'patient', fisioterapeuta: 'patient',
  outro_profissional: 'patient', responsavel: 'patient', familiar: 'patient', paciente: 'patient',
};

const clinical: Permission[] = ['patient.identify', 'patient.read', 'record.read', 'record.write', 'med.read', 'note.read', 'note.write', 'handoff.read', 'pending.manage'];
const lead: Permission[] = [...clinical, 'patient.write', 'plan.write', 'med.write', 'med.administer', 'med.delegate', 'limits.write', 'handoff.write', 'access.manage', 'patient.export', 'family.read'];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  // Papéis administrativos não veem conteúdo clínico.
  proprietario: ['patient.identify'],
  admin_institucional: ['patient.identify'],
  responsavel_tecnico: lead,
  coordenador: lead,
  enfermeiro: lead,
  medico: [...clinical, 'patient.write', 'med.write', 'med.delegate', 'limits.write', 'plan.write', 'patient.export'],
  tecnico_enfermagem: ['patient.identify', 'patient.read', 'record.read', 'record.write', 'med.read', 'med.administer', 'handoff.read', 'handoff.write', 'pending.manage'],
  cuidador: ['patient.identify', 'patient.read', 'record.read', 'record.write', 'med.read', 'med.assist', 'handoff.read', 'handoff.write'],
  nutricionista: clinical,
  fisioterapeuta: clinical,
  outro_profissional: ['patient.identify', 'patient.read', 'record.read', 'note.write'],
  // Responsável no domicílio: organiza o cuidado, mas não escreve evolução profissional nem define limites clínicos.
  responsavel: ['patient.identify', 'patient.read', 'patient.write', 'record.read', 'record.write', 'plan.write', 'med.read', 'med.write', 'med.assist', 'handoff.read', 'handoff.write', 'pending.manage', 'family.read', 'access.manage', 'patient.export'],
  familiar: ['patient.identify', 'family.read'],
  paciente: ['patient.identify', 'patient.read', 'record.read', 'med.read', 'note.read', 'family.read', 'patient.export'],
};

export const ORG_ADMIN_ROLES: Role[] = ['proprietario', 'admin_institucional'];
export const STAFF_ROLES: Role[] = ['admin_institucional', 'responsavel_tecnico', 'coordenador', 'medico', 'enfermeiro', 'tecnico_enfermagem', 'cuidador', 'nutricionista', 'fisioterapeuta', 'outro_profissional'];
/** Papéis que podem ser convidados diretamente para um paciente. */
export const PATIENT_INVITE_ROLES: Role[] = ['cuidador', 'medico', 'fisioterapeuta', 'nutricionista', 'outro_profissional', 'familiar', 'responsavel', 'paciente'];
/** No domicílio, o responsável pode liberar medicamentos ao cuidador. Na instituição, só a equipe habilitada. */
export const canDelegateMeds = (perms: Set<string>, orgKind: string) => perms.has('med.delegate') || (orgKind === 'domicilio' && perms.has('med.write'));
