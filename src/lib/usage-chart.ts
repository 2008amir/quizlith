export type ChartDay = { day: string; daily: number; subscription: number; referral: number; tests: number; total: number };
export const USAGE_SERIES = [
  { key: 'referral', label: 'Refer', color: 'var(--chart-3)' },
  { key: 'tests', label: 'Test', color: 'var(--chart-4)' },
  { key: 'daily', label: 'Daily', color: 'var(--chart-1)' },
  { key: 'subscription', label: 'Subscription', color: 'var(--chart-5)' },
] as const;
export type UsageFilter = 'all' | typeof USAGE_SERIES[number]['key'];
export function usageFilter(value: unknown): UsageFilter {
  return USAGE_SERIES.some(s => s.key === value) ? value as UsageFilter : 'all';
}
export function chartRange(value: unknown): number { return [7, 14, 30].includes(Number(value)) ? Number(value) : 30; }
export function chartDays(days: ChartDay[], start: string, end: string, range: number): ChartDay[] {
  const map = new Map(days.map(day => [day.day, day]));
  const stop = new Date(`${end}T00:00:00Z`);
  const cursor = new Date(stop); cursor.setUTCDate(cursor.getUTCDate() - chartRange(range) + 1);
  if (cursor < new Date(`${start}T00:00:00Z`)) cursor.setTime(new Date(`${start}T00:00:00Z`).getTime());
  const all: ChartDay[] = [];
  while (cursor <= stop) {
    const day = cursor.toISOString().slice(0, 10);
    all.push(map.get(day) ?? { day, daily: 0, subscription: 0, referral: 0, tests: 0, total: 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return all;
}
export function usedOnDay(day: ChartDay, filter: UsageFilter): number { return filter === 'all' ? day.total : day[filter]; }
export function usageTableDays(days: ChartDay[]): ChartDay[] { return [...days].sort((a, b) => b.day.localeCompare(a.day)); }
export function markerIndex(position: number, count: number): number { return Math.max(0, Math.min(count - 1, Math.round(position * (count - 1)))); }
export function dateLabel(day: string): string { return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
