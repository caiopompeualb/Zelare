'use client';
import { useEffect, useRef, useState } from 'react';
export type Pt = { at: number; label: string; v: number[]; by: string };
const COL = ['#2F8F6B', '#8A5BB5'];
/** Só desenha medições registradas. Intervalos sem medição aparecem como intervalos, sem valor estimado. */
export function LineChart({ pts, names, unit, from, to, min, max }: { pts: Pt[]; names: string[]; unit: string; from: number; to: number; min?: number | null; max?: number | null }) {
  const [h, setH] = useState<number | null>(null), ref = useRef<SVGSVGElement>(null), [W, setW] = useState(720), H = 260, L = 44, R = min != null || max != null ? 92 : 16, T = 16, B = 30;
  useEffect(() => { const el = ref.current?.parentElement; if (!el) return; const o = new ResizeObserver(() => setW(Math.max(280, Math.round(el.clientWidth)))); o.observe(el); return () => o.disconnect(); }, []);
  const all = [...pts.flatMap((p) => p.v), ...(min != null ? [min] : []), ...(max != null ? [max] : [])], lo0 = Math.min(...all), hi0 = Math.max(...all), pad = Math.max((hi0 - lo0) * 0.15, hi0 * 0.02, 0.5), span = hi0 - lo0 + 2 * pad;
  const step = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => span / s <= 5) ?? 200, lo = Math.floor((lo0 - pad) / step) * step, hi = Math.ceil((hi0 + pad) / step) * step;
  const x = (t: number) => L + ((t - from) / (to - from)) * (W - L - R), y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B), ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => +(lo + i * step).toFixed(1)), f = (n: number) => String(n).replace('.', ',');
  const d = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }), last = pts.at(-1)!, p = h === null ? null : pts[h]!;
  const move = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(), mx = ((e.clientX - b.left) / b.width) * W; setH(pts.reduce((a, q, i) => (Math.abs(x(q.at) - mx) < Math.abs(x(pts[a]!.at) - mx) ? i : a), 0)); };
  return <figure className="relative">
    {names.length > 1 && <figcaption className="mb-2 flex gap-4 text-sm">{names.map((n, i) => <span key={n} className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4" style={{ background: COL[i] }} />{n}</span>)}</figcaption>}
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y outline-offset-4" role="img" tabIndex={0} aria-label={`${names.join(' e ')}: ${pts.length} medições. Última: ${last.v.map(f).join('/')} ${unit}. A tabela abaixo traz todos os valores.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setH(null)} onKeyDown={(e) => { if (e.key === 'ArrowLeft') setH((i) => Math.max(0, (i ?? pts.length) - 1)); if (e.key === 'ArrowRight') setH((i) => Math.min(pts.length - 1, (i ?? -1) + 1)); }}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e6e3da" /><text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#55645e">{f(t)}</text></g>)}
      {[min, max].map((l, i) => l != null && <g key={i}><line x1={L} x2={W - R} y1={y(l)} y2={y(l)} stroke="#55645e" strokeDasharray="4 4" /><text x={W - R + 6} y={y(l) + 4} fontSize="11" fill="#55645e">{i ? 'até' : 'desde'} {f(l)}{names.length > 1 ? ' (máx.)' : ''}</text></g>)}
      <text x={L} y={H - 8} fontSize="12" fill="#55645e">{d(from)}</text><text x={W - R} y={H - 8} textAnchor="end" fontSize="12" fill="#55645e">{d(to)}</text>
      {p && <line x1={x(p.at)} x2={x(p.at)} y1={T} y2={H - B} stroke="#8b968f" />}
      {names.map((_, s) => <g key={s}><polyline fill="none" stroke={COL[s]} strokeWidth="2" strokeLinejoin="round" points={pts.map((q) => `${x(q.at)},${y(q.v[s]!)}`).join(' ')} />{pts.map((q, i) => <circle key={i} cx={x(q.at)} cy={y(q.v[s]!)} r={h === i ? 6 : 4.5} fill={COL[s]} stroke="#fff" strokeWidth="2" />)}</g>)}
    </svg>
    {p && <div className="pointer-events-none absolute top-6 rounded-xl bg-verde px-3 py-2 text-sm text-white" style={{ left: `clamp(0px, calc(${(x(p.at) / W) * 100}% - 4.5rem), calc(100% - 10rem))` }}><b>{p.v.map(f).join('/')} {unit}</b><br />{p.label}<br />{p.by}</div>}
  </figure>;
}
