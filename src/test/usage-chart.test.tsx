import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chartDays, markerIndex, usedOnDay, usageTableDays, type ChartDay } from '@/lib/usage-chart';
import { UsageChart } from '@/components/usage-chart';
const days: ChartDay[] = [
  {day:'2026-12-26',daily:3,subscription:2,referral:4,tests:1,total:10},
  {day:'2026-12-27',daily:1,subscription:0,referral:0,tests:2,total:3},
];
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('usage chart totals and selection', () => {
  it('lists today first, then yesterday and earlier days in the 30-day table without changing chart order', () => {
    const chronological = chartDays(days, '2026-11-28', '2026-12-27', 30);
    const rows = usageTableDays(chronological);
    expect(rows).toHaveLength(30);
    expect(rows.map(row => row.day)).toEqual(Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 11, 27 - i)).toISOString().slice(0, 10)));
    expect(chronological[0]?.day).toBe('2026-11-28');
    expect(rows[0]?.total).toBe(3);
    expect(rows[1]?.total).toBe(10);
  });
  it('uses UTC dates and fills days without requests with zero', () => {
    const result=chartDays(days,'2026-12-01','2026-12-27',7);
    expect(result).toHaveLength(7); expect(result[0]).toMatchObject({day:'2026-12-21',total:0}); expect(result[6]).toEqual(days[1]);
  });
  it.each([['all',10],['daily',3],['subscription',2],['referral',4],['tests',1]] as const)('shows only %s usage when filtered', (filter,total) => {expect(usedOnDay(days[0]!,filter)).toBe(total);});
  it('snaps marker to the closest date without leaving the date range', () => {
    expect(markerIndex(0.5,7)).toBe(3); expect(markerIndex(-1,7)).toBe(0); expect(markerIndex(2,7)).toBe(6);
  });
  it('keeps a stopped marker date and updates totals with keyboard and answer filters', () => {
    vi.stubGlobal('ResizeObserver', class { observe(){} disconnect(){} });
    const props={days,start:'2026-12-26',end:'2026-12-27',range:7,onFilterChange:vi.fn(),onRangeChange:vi.fn()};
    const {rerender}=render(<UsageChart {...props} filter="all"/>);
    const slider=screen.getByRole('slider',{name:'Usage date marker'});
    fireEvent.keyDown(slider,{key:'End'});
    expect(slider).toHaveAttribute('aria-valuetext','2026-12-27: 3 answers used');
    fireEvent.keyDown(slider,{key:'ArrowLeft'});
    expect(screen.getByTestId('usage-selected')).toHaveTextContent('10 total answers used');
    rerender(<UsageChart {...props} filter="referral"/>);
    expect(slider).toHaveAttribute('aria-valuetext','2026-12-26: 4 answers used');
    expect(screen.getByTestId('usage-selected')).toHaveTextContent('4 Refer answers used');
    expect(screen.queryByTestId('usage-line-daily')).not.toBeInTheDocument();
    expect(screen.getByTestId('usage-line-referral')).toBeInTheDocument();
  });
});
