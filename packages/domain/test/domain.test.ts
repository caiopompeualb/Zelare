import { describe as d, expect, it } from 'vitest';
import { describe as text, dueOn, limitStatus, parseRecord, parseTimes, ROLE_PERMISSIONS, structure, zoned, localDate } from '../src/index.ts';

d('relato para registro', () => {
  it('estrutura o exemplo do briefing sem acrescentar nada', () => {
    const r = structure('Dona Helena dormiu bem, aceitou metade do café da manhã, apresentou pressão de 128 por 76 e caminhou com auxílio.');
    expect(r.drafts.map((x) => [x.kind, x.data])).toEqual([
      ['sono', { qualidade: 'bem' }], ['alimentacao', { refeicao: 'cafe', aceitacao: 'metade' }], ['mobilidade', { tipo: 'caminhou_auxilio' }], ['sinais', { pas: 128, pad: 76 }]]);
    expect(r.leftover).toEqual([]);
  });
  it('não transforma negação, dúvida ou plano em dado', () => {
    for (const s of ['não dormiu bem', 'acho que a pressão estava 120 por 80', 'não caiu', 'vai tomar banho', 'ontem recusou o almoço'])
      expect(structure(s), s).toEqual({ drafts: [], leftover: [s] });
  });
  it('devolve o que não entendeu', () => expect(structure('comeu bem no almoço. A filha ligou')).toEqual({ drafts: [], leftover: ['comeu bem no almoço', 'A filha ligou'] }));
  it('aceita decimais e pressão falada', () => expect(structure('temperatura 36,8. pressão 12 por 8').drafts[0]!.data).toEqual({ pas: 120, pad: 80, temp: 36.8 }));
  it('descarta valor impossível', () => expect(structure('saturação 150').drafts).toEqual([]));
  it('queda vira intercorrência com o texto original', () => expect(structure('Caiu no banheiro').drafts[0]).toMatchObject({ kind: 'intercorrencia', data: { tipo: 'queda' }, note: 'Caiu no banheiro' }));
});
d('registros', () => {
  it('campo vazio fica ausente', () => { const r = parseRecord('sinais', { fc: '72', temp: '' }, ''); expect(r).toMatchObject({ ok: true, value: { data: { fc: 72 } } }); expect(r.ok && 'temp' in r.value.data).toBe(false); });
  it.each([['sinais', { pas: 80, pad: 120 }], ['sinais', { pas: 120 }], ['sinais', {}], ['intercorrencia', { tipo: 'queda' }], ['alimentacao', { aceitacao: 'x' }], ['nada', {}]])('recusa %s %o', (k, v) => expect(parseRecord(k, v, '').ok).toBe(false));
  it('descreve em português', () => expect(text('sinais', { pas: 128, pad: 76, temp: 36.5 })).toBe('Pressão 128/76 mmHg, Temperatura 36,5 °C'));
  it('nunca chama ausência de normal', () => { expect(limitStatus('fc', undefined, [])).toBe('sem_registro'); expect(limitStatus('fc', 200, [])).toBe('sem_limite'); expect(limitStatus('fc', 110, [{ metric: 'fc', min: null, max: 100 }])).toBe('fora'); });
});
d('agenda', () => {
  it('interpreta horários', () => { expect(parseTimes('20h, 8 14:30')).toEqual(['08:00', '14:30', '20:00']); expect(parseTimes('25h')).toBeNull(); });
  it('respeita vigência e dia da semana', () => {
    const i = { times: ['08:00'], weekdays: [3], starts_on: '2026-12-01', ends_on: '2026-12-23' };
    expect(dueOn([i], '2026-12-23')).toHaveLength(1); expect(dueOn([i], '2026-12-24')).toHaveLength(0); expect(dueOn([i], '2026-12-30')).toHaveLength(0);
  });
  it('usa o fuso da instituição', () => { expect(zoned('2026-12-23T22:30', 'America/Sao_Paulo').toISOString()).toBe('2026-12-24T01:30:00.000Z'); expect(localDate('America/Sao_Paulo', new Date('2026-12-24T01:30Z'))).toBe('2026-12-23'); });
});
d('mapa de permissões', () => {
  it('papéis administrativos não têm acesso clínico', () => { for (const r of ['proprietario', 'admin_institucional'] as const) expect(ROLE_PERMISSIONS[r]).toEqual(['patient.identify']); });
  it('cuidador não administra livremente nem escreve evolução', () => { for (const p of ['med.administer', 'note.write', 'med.write', 'limits.write'] as const) expect(ROLE_PERMISSIONS.cuidador).not.toContain(p); });
  it('familiar só vê o resumo', () => expect(ROLE_PERMISSIONS.familiar).toEqual(['patient.identify', 'family.read']));
});
