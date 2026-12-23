import { parseRecord, type RecordInput } from './records.ts';
/**
 * Transforma um relato livre em rascunhos de registro, por regras fixas (sem IA generativa).
 * Princípios: só extrai o que foi dito; o que não reconhece volta em `leftover`; frase negada ou incerta não vira dado.
 * O resultado é sempre um rascunho que uma pessoa precisa conferir.
 */
export type Draft = RecordInput & { source: string };
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const UNSURE = /\b(nao|nem|sem|acho|talvez|parece|quase|ontem|amanha|deveria|vai|ira)\b/;
const NUM = '(\\d{1,3}(?:[.,]\\d)?)';

export function structure(text: string): { drafts: Draft[]; leftover: string[] } {
  const parts = text.split(/(?:[.;!?\n]+(?!\d)|,(?!\d)|\s+e\s+(?=(?:caminhou|dormiu|aceitou|tomou banho|bebeu|recusou|apresentou|ficou)\b))/i).map((s) => s.trim()).filter(Boolean);
  const drafts: Draft[] = [], leftover: string[] = [];
  const vit: Record<string, number> = {}, vitSrc: string[] = [];
  const add = (kind: string, data: Record<string, string | number>, src: string, note = '') => {
    const r = parseRecord(kind, data, note);
    if (r.ok) { drafts.push({ ...r.value, source: src }); return true; }
    return false;
  };
  for (const p of parts) {
    const n = norm(p);
    let hit = false;
    const fall = /\b(caiu|queda)\b/.test(n);
    if (UNSURE.test(n)) { leftover.push(p); continue; }
    if (fall) { add('intercorrencia', { tipo: 'queda' }, p, p); continue; }
    const bp = n.match(/\b(?:pressao|pa)\b[^\d]{0,20}(\d{2,3})\s*(?:por|x|\/)\s*(\d{1,3})/);
    if (bp) {
      let a = Number(bp[1]), b = Number(bp[2]);
      if (a < 30 && b < 20) { a *= 10; b *= 10; } // "12 por 8" é a forma falada de 120 por 80
      if (parseRecord('sinais', { pas: a, pad: b }, '').ok) { vit.pas = a; vit.pad = b; hit = true; }
    }
    for (const [key, re] of [['fc', `(?:frequencia cardiaca|batimentos?|pulso)[^\\d]{0,15}${NUM}`], ['spo2', `(?:saturacao|saturando|oxigenio)[^\\d]{0,15}${NUM}`], ['temp', `temperatura[^\\d]{0,15}${NUM}`], ['glicemia', `(?:glicemia|glicose|dextro)[^\\d]{0,15}${NUM}`], ['peso', `(?:peso|pesou|pesando)[^\\d]{0,10}${NUM}`]] as const) {
      const m = n.match(new RegExp(`\\b${re}`));
      if (m) { const v = Number(m[1]!.replace(',', '.')); if (parseRecord('sinais', { [key]: v }, '').ok) { vit[key] = v; hit = true; } }
    }
    if (hit) vitSrc.push(p);
    const meal = /cafe/.test(n) ? 'cafe' : /almoco|almocou/.test(n) ? 'almoco' : /jantar|jantou/.test(n) ? 'jantar' : /lanche/.test(n) ? 'lanche' : /\bceia\b/.test(n) ? 'ceia' : '';
    const acc = /recusou/.test(n) ? 'recusou' : /metade/.test(n) ? 'metade' : /pouco/.test(n) ? 'pouco' : /maior parte|quase tudo/.test(n) ? 'maior_parte' : /\btud[oa]\b|\btod[oa]\b/.test(n) ? 'tudo' : '';
    if (meal && acc) hit = add('alimentacao', { refeicao: meal, aceitacao: acc }, p) || hit;
    const ml = n.match(/(\d{2,4})\s*ml\b/);
    if (ml) hit = add('hidratacao', { ml: Number(ml[1]) }, p) || hit;
    if (/dormiu bem/.test(n)) hit = add('sono', { qualidade: 'bem' }, p) || hit;
    else if (/dormiu mal/.test(n)) hit = add('sono', { qualidade: 'mal' }, p) || hit;
    else if (/acordou (algumas|varias|muitas) vezes/.test(n)) hit = add('sono', { qualidade: 'interrompido' }, p) || hit;
    if (/(caminhou|andou).*(auxilio|ajuda|apoio|andador|bengala)/.test(n)) hit = add('mobilidade', { tipo: 'caminhou_auxilio' }, p) || hit;
    if (/banho no leito/.test(n)) hit = add('higiene', { tipo: 'banho_leito' }, p) || hit;
    else if (/(tomou|deu|dei|fez) banho/.test(n)) hit = add('higiene', { tipo: 'banho' }, p) || hit;
    if (!hit) leftover.push(p);
  }
  if (Object.keys(vit).length) add('sinais', vit, vitSrc.join('; '));
  return { drafts, leftover };
}
