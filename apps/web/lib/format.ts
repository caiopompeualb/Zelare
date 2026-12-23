export const dt = (d: Date | string, tz: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
export const hm = (d: Date | string, tz: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(d));
export const dayLong = (d: Date | string, tz: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d));
export const dateBr = (s: string | null) => (s ? s.split('-').reverse().join('/') : 'não informada');
export const age = (b: string | null) => { if (!b) return null; const n = new Date(), x = new Date(b + 'T12:00'); return n.getFullYear() - x.getFullYear() - (n < new Date(n.getFullYear(), x.getMonth(), x.getDate()) ? 1 : 0); };
export const money = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const initials = (n: string) => n.replace(/^Dra?\.\s*/, '').split(' ').filter((_, i, a) => i === 0 || i === a.length - 1).map((x) => x[0]).join('');
