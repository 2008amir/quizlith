import { queryOptions } from '@tanstack/react-query';
import { getMember, getHistory, getUsageChart, getReferrals } from './member.functions';
export const memberQuery = (userId: string) => queryOptions({ queryKey: ['member', userId], queryFn: () => getMember(), staleTime: 0, refetchOnMount: "always" });
export const historyQuery = (userId: string, page: number) => queryOptions({ queryKey: ['history', userId, page], queryFn: () => getHistory({ data: { page } }), staleTime: 0, refetchOnMount: "always" });
export const chartQuery = (userId: string, offset: number) => queryOptions({ queryKey: ['usage', userId, offset], queryFn: () => getUsageChart({ data: { offset } }), staleTime: 0, refetchOnMount: "always" });
export const referralsQuery = (userId: string, page: number) => queryOptions({ queryKey: ['referrals', userId, page], queryFn: () => getReferrals({ data: { page } }), staleTime: 0, refetchOnMount: "always" });
