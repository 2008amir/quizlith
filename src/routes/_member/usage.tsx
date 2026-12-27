import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { MemberIntro, MemberError } from '@/components/member-layout';
import { UsageChart } from '@/components/usage-chart';
import { chartQuery } from '@/lib/member.queries';
import { pageHead } from '@/lib/membership';
import { chartDays, chartRange, usageFilter, usedOnDay, usageTableDays, USAGE_SERIES } from '@/lib/usage-chart';
export const Route = createFileRoute('/_member/usage')({
  validateSearch: (s: Record<string, unknown>): { offset?: number; range?: number; answerType?: string } => ({ offset: Math.min(1200, Math.max(0, Math.floor(Number(s['offset']) || 0))), range: chartRange(s['range']), answerType: usageFilter(s['answerType']) }),
  loaderDeps: ({ search }) => ({ offset: search.offset ?? 0 }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(chartQuery(context.memberId, deps.offset)),
  head: () => pageHead('Usage', 'Explore successful answers with colored usage lines, date filters and daily totals.', true),
  errorComponent: MemberError, notFoundComponent: () => <p>Usage not found.</p>, component: Usage,
});
function Usage() {
  const search = Route.useSearch(); const navigate = Route.useNavigate();
  const offset = search.offset ?? 0, range = chartRange(search.range), filter = usageFilter(search.answerType);
  const { memberId } = Route.useRouteContext();
  const chart = useSuspenseQuery(chartQuery(memberId, offset)).data;
  const visibleDays = usageTableDays(chartDays(chart.days, chart.start, chart.end, range));
  const series = USAGE_SERIES.filter(s => filter === 'all' || s.key === filter);
  return <>
    <MemberIntro eyebrow="SEE HOW FAR YOU’VE COME" title="Your practice, in perspective." description="Explore your successful answers by date and credit source. Drag the chart marker for a closer look at any day." />
    <UsageChart days={chart.days} start={chart.start} end={chart.end} range={range} filter={filter} onRangeChange={range => { void navigate({ search: prev => ({ ...prev, range }), resetScroll: false }); }} onFilterChange={answerType => { void navigate({ search: prev => ({ ...prev, answerType }), resetScroll: false }); }} />
    <div className="my-5 flex flex-wrap items-center justify-between gap-3 text-sm">
      <Link to="/usage" search={{ ...search, offset: offset + 1 }} className="text-primary">← Previous 30 days</Link>
      <span className="text-xs text-muted-foreground">{visibleDays.reduce((sum, d) => sum + usedOnDay(d, filter), 0)} answers in this period</span>
      {offset > 0 ? <Link to="/usage" search={{ ...search, offset: offset - 1 }} className="text-primary">Next 30 days →</Link> : <span />}
    </div>
    <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-left text-sm"><caption className="sr-only">Answer credits used by date</caption><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className="px-5 py-4 font-medium whitespace-nowrap">Date (UTC)</th>{series.map(s => <th key={s.key} className="px-5 py-4 font-medium">{s.label}</th>)}<th className="px-5 py-4 font-medium">Total</th></tr></thead><tbody>{visibleDays.map(d => <tr key={d.day} className="border-b border-border last:border-0"><td className="px-5 py-4 whitespace-nowrap">{d.day}</td>{series.map(s => <td key={s.key} className="px-5 py-4">{d[s.key]}</td>)}<td className="px-5 py-4 font-medium">{usedOnDay(d, filter)}</td></tr>)}</tbody></table></div>
    <p className="mt-4 text-xs text-muted-foreground">Usage means successful answer requests, not AI tokens. Failed or cancelled answers are not charged. All dates use UTC.</p>
  </>;
}
