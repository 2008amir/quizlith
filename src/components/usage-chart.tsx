import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Activity, GripVertical } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { chartDays, chartRange, dateLabel, markerIndex, usedOnDay, usageFilter, USAGE_SERIES, type ChartDay, type UsageFilter } from '@/lib/usage-chart';
export type { ChartDay } from '@/lib/usage-chart';

type Props = { days: ChartDay[]; start: string; end: string; range: number; filter: UsageFilter; onFilterChange: (filter: UsageFilter) => void; onRangeChange: (range: number) => void };
export function UsageChart({ days, start, end, range, filter, onFilterChange, onRangeChange }: Props) {
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!plot.current) return;
    const observer = new ResizeObserver(entries => { const entry = entries[0]; if (entry) setWidth(Math.max(240, entry.contentRect.width)); });
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, []);
  const all = chartDays(days, start, end, range);
  const series = USAGE_SERIES.filter(s => filter === 'all' || s.key === filter);
  const selected = all.findIndex(d => d.day === selectedDate);
  const index = selected >= 0 ? selected : Math.floor((all.length - 1) / 2);
  const day = all[index];
  if (!day) return <p>No usage dates available.</p>;
  const total = all.reduce((sum, d) => sum + usedOnDay(d, filter), 0);
  const max = Math.max(4, ...all.flatMap(d => series.map(s => d[s.key])));
  const ceiling = Math.ceil(max / 4) * 4;
  const left = 32, right = width - 16, top = 20, bottom = 220;
  const x = (i: number) => left + i / Math.max(1, all.length - 1) * (right - left);
  const y = (count: number) => bottom - count / ceiling * (bottom - top);
  const ticks = new Set([0, Math.round((all.length - 1) / 2), all.length - 1]);
  if (width > 550) { ticks.add(Math.round((all.length - 1) / 4)); ticks.add(Math.round((all.length - 1) * 3 / 4)); }
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - bounds.left) * width / bounds.width - left) / (right - left);
    setSelectedDate(all[markerIndex(position, all.length)]?.day ?? null);
  };
  return <section className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6" aria-label="Answer usage activity">
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div><h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Activity size={19} className="text-primary" />Daily answer activity</h2><p className="mt-1 text-xs text-muted-foreground">{all[0]?.day} — {end} · UTC</p></div>
      <div className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:min-w-80">
        <div><p className="mb-2 text-xs text-muted-foreground">Date range</p><Select value={String(range)} onValueChange={v => onRangeChange(chartRange(v))}><SelectTrigger aria-label="Date range" className="rounded-xl"><SelectValue /></SelectTrigger><SelectContent>{[7, 14, 30].map(n => <SelectItem key={n} value={String(n)}>{n} days</SelectItem>)}</SelectContent></Select></div>
        <div><p className="mb-2 text-xs text-muted-foreground">Answer type</p><Select value={filter} onValueChange={v => onFilterChange(usageFilter(v))}><SelectTrigger aria-label="Answer type" className="rounded-xl"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All</SelectItem>{USAGE_SERIES.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent></Select></div>
      </div>
    </div>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3">
      <div role="status" data-testid="usage-selected"><p className="text-xs text-muted-foreground">{dateLabel(day.day)} · {day.day} · UTC</p><p className="mt-1 text-sm font-semibold">{usedOnDay(day, filter)} {filter === 'all' ? 'total' : series[0]?.label} answers used</p></div>
      <div className="text-right"><p className="font-display text-2xl font-semibold text-primary">{total}</p><p className="text-[11px] text-muted-foreground">in this period{filter !== 'all' ? ` · ${series[0]?.label}` : ''}</p></div>
    </div>
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">{series.map(s => <span key={s.key} className="flex items-center gap-2"><i className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />{s.label}<span className="font-medium text-foreground">{day[s.key]}</span></span>)}</div>
    <div ref={plot} className="mt-4 w-full min-w-0">
      <svg viewBox={`0 0 ${width} 265`} className="w-full touch-pan-y select-none rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring" style={{ height: 265 }} role="slider" tabIndex={0} aria-label="Usage date marker" aria-valuemin={0} aria-valuemax={all.length - 1} aria-valuenow={index} aria-valuetext={`${day.day}: ${usedOnDay(day, filter)} answers used`} aria-orientation="horizontal"
        onPointerDown={e => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); move(e); }}
        onPointerMove={e => { if (dragging) move(e); }} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} onLostPointerCapture={() => setDragging(false)}
        onKeyDown={e => { let next = index; if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next--; else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next++; else if (e.key === 'Home') next = 0; else if (e.key === 'End') next = all.length - 1; else return; e.preventDefault(); setSelectedDate(all[Math.max(0, Math.min(all.length - 1, next))]?.day ?? null); }}>
        {[0, 1, 2, 3, 4].map(i => <g key={i}><line x1={left} x2={right} y1={y(ceiling * i / 4)} y2={y(ceiling * i / 4)} stroke="var(--border)" strokeDasharray="3 5" /><text x={left - 10} y={y(ceiling * i / 4) + 4} textAnchor="end" fill="var(--muted-foreground)" fontSize={11}>{ceiling * i / 4}</text></g>)}
        {series.map(s => <path key={s.key} data-testid={`usage-line-${s.key}`} d={all.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d[s.key])}`).join(' ')} stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />)}
        <line data-testid="usage-marker" x1={x(index)} x2={x(index)} y1={top} y2={bottom} stroke="var(--foreground)" strokeWidth={1.5} strokeDasharray="4 4" />
        {series.map(s => <circle key={s.key} cx={x(index)} cy={y(day[s.key])} r={4} fill={s.color} stroke="var(--card)" strokeWidth={2} />)}
        <g style={{ cursor: 'ew-resize' }}><rect x={x(index) - 12} y={top + 70} width={24} height={36} rx={8} fill="var(--card)" stroke="var(--border)" /><GripVertical x={x(index) - 8} y={top + 80} width={16} height={16} color="var(--muted-foreground)" /></g>
        {[...ticks].sort((a,b) => a-b).map(i => <text key={i} x={x(i)} y={246} textAnchor={i === 0 ? 'start' : i === all.length - 1 ? 'end' : 'middle'} fill="var(--muted-foreground)" fontSize={11}>{dateLabel(all[i]!.day)}</text>)}
      </svg>
    </div>
    <p className="mt-2 text-xs leading-5 text-muted-foreground">Drag the vertical line to see a date’s usage. You can also tap the chart or use the arrow keys.</p>
    {total === 0 && <p className="mt-3 text-sm text-muted-foreground">No {filter === 'all' ? '' : `${series[0]?.label.toLowerCase()} `}answers in this period.</p>}
  </section>;
}
