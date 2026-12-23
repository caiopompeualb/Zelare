import { z } from 'zod';
export type Field = { key: string; label: string; unit?: string; type: 'number' | 'choice'; options?: Record<string, string>; min?: number; max?: number; step?: number };
export type Kind = { label: string; group: 'rotina' | 'saude' | 'evento'; fields: Field[]; noteRequired?: boolean; family: boolean };
const choice = (key: string, label: string, options: Record<string, string>): Field => ({ key, label, type: 'choice', options });
const num = (key: string, label: string, unit: string, min: number, max: number, step = 1): Field => ({ key, label, unit, type: 'number', min, max, step });

/** Faixas numéricas abaixo só barram erro de digitação. Não são valores de referência clínica. */
export const VITALS: Field[] = [
  num('pas', 'Pressão máxima', 'mmHg', 50, 300), num('pad', 'Pressão mínima', 'mmHg', 20, 200),
  num('fc', 'Frequência cardíaca', 'bpm', 20, 250), num('fr', 'Frequência respiratória', 'rpm', 4, 80),
  num('temp', 'Temperatura', '°C', 30, 44, 0.1), num('spo2', 'Saturação', '%', 40, 100),
  num('glicemia', 'Glicemia capilar', 'mg/dL', 10, 900), num('peso', 'Peso', 'kg', 20, 300, 0.1), num('dor', 'Dor (0 a 10)', '', 0, 10),
];
export const KINDS = {
  alimentacao: { label: 'Alimentação', group: 'rotina', family: true, fields: [
    choice('refeicao', 'Refeição', { cafe: 'Café da manhã', lanche: 'Lanche', almoco: 'Almoço', jantar: 'Jantar', ceia: 'Ceia' }),
    choice('aceitacao', 'Quanto aceitou', { tudo: 'Tudo', maior_parte: 'A maior parte', metade: 'Metade', pouco: 'Pouco', recusou: 'Recusou' })] },
  hidratacao: { label: 'Hidratação', group: 'rotina', family: true, fields: [num('ml', 'Quantidade', 'mL', 10, 3000)] },
  higiene: { label: 'Banho e higiene', group: 'rotina', family: true, fields: [choice('tipo', 'O que foi feito', { banho: 'Banho', banho_leito: 'Banho no leito', oral: 'Higiene oral', intima: 'Higiene íntima', outra: 'Outra' })] },
  eliminacao: { label: 'Fralda e eliminações', group: 'rotina', family: false, fields: [
    choice('urina', 'Urina', { sim: 'Sim', nao: 'Não' }), choice('fezes', 'Fezes', { sim: 'Sim', nao: 'Não' }), choice('fralda', 'Trocou a fralda', { sim: 'Sim', nao: 'Não' })] },
  sono: { label: 'Sono', group: 'rotina', family: true, fields: [choice('qualidade', 'Como dormiu', { bem: 'Dormiu bem', interrompido: 'Acordou algumas vezes', mal: 'Dormiu mal' }), num('horas', 'Horas', 'h', 0, 24, 0.5)] },
  humor: { label: 'Humor', group: 'rotina', family: true, fields: [choice('estado', 'Como está', { tranquilo: 'Tranquilo', alegre: 'Alegre', sonolento: 'Sonolento', triste: 'Triste', agitado: 'Agitado', confuso: 'Confuso' })] },
  mobilidade: { label: 'Mobilidade', group: 'rotina', family: true, fields: [choice('tipo', 'O que fez', { caminhou_so: 'Caminhou sem ajuda', caminhou_auxilio: 'Caminhou com auxílio', cadeira: 'Ficou na cadeira', leito: 'Ficou no leito' })] },
  decubito: { label: 'Mudança de posição', group: 'rotina', family: false, fields: [choice('posicao', 'Nova posição', { costas: 'De costas', direito: 'Lado direito', esquerdo: 'Lado esquerdo', sentado: 'Sentado' })] },
  pele: { label: 'Pele', group: 'saude', family: false, fields: [choice('estado', 'O que observou', { sem_alteracao: 'Nada diferente', vermelhidao: 'Vermelhidão', ferida: 'Ferida', outro: 'Outra alteração' })] },
  atividade: { label: 'Atividade', group: 'rotina', family: true, fields: [choice('tipo', 'Tipo', { fisica: 'Física', recreativa: 'Recreativa', social: 'Social', cognitiva: 'Estímulo cognitivo' })] },
  visita: { label: 'Visita', group: 'rotina', family: true, fields: [] , noteRequired: true },
  consulta: { label: 'Consulta ou procedimento', group: 'saude', family: true, fields: [], noteRequired: true },
  sinais: { label: 'Sinais e medidas', group: 'saude', family: false, fields: VITALS },
  intercorrencia: { label: 'Intercorrência', group: 'evento', family: false, noteRequired: true, fields: [
    choice('tipo', 'O que aconteceu', { queda: 'Queda', febre: 'Febre', recusa_alimentar: 'Recusa alimentar', lesao_pele: 'Lesão de pele', comportamento: 'Mudança de comportamento', medicamento: 'Ocorrência com medicamento', falta_de_ar: 'Falta de ar', outro: 'Outra' })] },
} as const satisfies Record<string, Kind>;
export type KindKey = keyof typeof KINDS;
export const kindOf = (k: string): Kind => (KINDS as Record<string, Kind>)[k] ?? { label: k, group: 'rotina', family: false, fields: [] };

export type RecordInput = { kind: KindKey; data: Record<string, string | number>; note: string };
/** Valida e limpa um registro. Campo vazio fica ausente: nunca é preenchido por suposição. */
export function parseRecord(kind: string, raw: Record<string, unknown>, note: unknown): { ok: true; value: RecordInput } | { ok: false; error: string } {
  if (!(kind in KINDS)) return { ok: false, error: 'Tipo de registro desconhecido.' };
  const k = kindOf(kind), data: Record<string, string | number> = {}, text = z.string().trim().max(2000).catch('').parse(note ?? '');
  for (const f of k.fields) {
    const v = raw[f.key];
    if (v === undefined || v === null || v === '') continue;
    if (f.type === 'choice') {
      if (!f.options?.[String(v)]) return { ok: false, error: `${f.label}: opção inválida.` };
      data[f.key] = String(v);
    } else {
      const n = Number(String(v).replace(',', '.'));
      if (!Number.isFinite(n) || n < f.min! || n > f.max!) return { ok: false, error: `${f.label}: confira o valor. Parece um erro de digitação.` };
      data[f.key] = n;
    }
  }
  if (kind === 'sinais') {
    if (('pas' in data) !== ('pad' in data)) return { ok: false, error: 'Informe a pressão máxima e a mínima.' };
    if ('pas' in data && Number(data.pas) <= Number(data.pad)) return { ok: false, error: 'A pressão máxima precisa ser maior que a mínima.' };
  }
  if (kind === 'intercorrencia' && !data.tipo) return { ok: false, error: 'Escolha o que aconteceu.' };
  if (k.noteRequired && !text) return { ok: false, error: 'Descreva o que aconteceu.' };
  if (!Object.keys(data).length && !text) return { ok: false, error: 'Preencha pelo menos uma informação.' };
  return { ok: true, value: { kind: kind as KindKey, data, note: text } };
}
const fmt = (n: number) => String(n).replace('.', ',');
export function describe(kind: string, data: Record<string, unknown>): string {
  const k = kindOf(kind), out: string[] = [];
  if (data.pas !== undefined && data.pad !== undefined) out.push(`Pressão ${data.pas}/${data.pad} mmHg`);
  for (const f of k.fields) {
    const v = data[f.key];
    if (v === undefined || f.key === 'pas' || f.key === 'pad') continue;
    out.push(f.type === 'choice' ? (['sim', 'nao'].includes(String(v)) ? `${f.label}: ${f.options![String(v)]!.toLowerCase()}` : f.options![String(v)] ?? String(v)) : kind === 'sinais' ? `${f.label} ${fmt(Number(v))}${f.unit ? ' ' + f.unit : ''}` : `${fmt(Number(v))} ${f.unit}`);
  }
  return out.map((x, i) => (i && kind !== 'sinais' ? x[0]!.toLowerCase() + x.slice(1) : x)).join(', ');
}
export type Limit = { metric: string; min: number | null; max: number | null };
/** Compara só com limites que um profissional definiu para este paciente. Sem limite, não classifica. */
export function limitStatus(metric: string, value: number | undefined, limits: Limit[]): 'sem_registro' | 'sem_limite' | 'dentro' | 'fora' {
  if (value === undefined) return 'sem_registro';
  const l = limits.find((x) => x.metric === metric);
  if (!l || (l.min === null && l.max === null)) return 'sem_limite';
  return (l.min !== null && value < l.min) || (l.max !== null && value > l.max) ? 'fora' : 'dentro';
}
