export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
/** "8h, 14:00 20" → ["08:00","14:00","20:00"]; devolve null se algo for inválido. */
export function parseTimes(s: string): string[] | null {
  const out = s.split(/[\s,;]+/).filter(Boolean).map((t) => { const m = t.match(/^(\d{1,2})(?:[:hH](\d{2})?)?$/); return m ? `${m[1]!.padStart(2, '0')}:${m[2] ?? '00'}` : ''; });
  return out.every(isTime) ? [...new Set(out)].sort() : null;
}
const parts = (tz: string, d: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
export const localDate = (tz: string, d = new Date()) => { const p = parts(tz, d); return `${p.year}-${p.month}-${p.day}`; };
export const localTime = (tz: string, d = new Date()) => { const p = parts(tz, d); return `${p.hour}:${p.minute}`; };
/** Converte "2026-12-23T08:00" no fuso da instituição para instante UTC. */
export function zoned(local: string, tz: string): Date {
  const guess = new Date(local + ':00Z'), p = parts(tz, guess);
  const shown = Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
  return new Date(guess.getTime() * 2 - shown);
}
export type DueItem<T> = { item: T; date: string; time: string | null };
/** Doses/tarefas previstas em um dia. Dia da semana: 0 = domingo. Sem `weekdays` = todos os dias. */
export function dueOn<T extends { times: string[]; weekdays?: number[] | null; starts_on: string; ends_on: string | null }>(items: T[], date: string): DueItem<T>[] {
  const wd = new Date(date + 'T12:00Z').getUTCDay();
  return items.filter((i) => i.starts_on <= date && (!i.ends_on || i.ends_on >= date) && (!i.weekdays?.length || i.weekdays.includes(wd)))
    .flatMap((i) => i.times.map((time) => ({ item: i, date, time }))).sort((a, b) => a.time.localeCompare(b.time));
}
