import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SharedLogin } from '@/components/shared-login';
import { LiveUpdates } from '@/components/live-updates';
import type { MemberUser } from '@/lib/member-auth';
import { memberQuery } from '@/lib/member.queries';
const AccountContext = createContext<{ user: MemberUser | null; ready: boolean }>({ user: null, ready: false });
export function AccountProvider({ children, user }: { children: ReactNode; user: MemberUser | null }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const { data: member } = useQuery({ ...memberQuery(user?.id ?? ''), enabled: ready && !!user });
  useEffect(() => {
    if (user && member && ['light', 'dark', 'glass'].includes(member.profile.theme)) document.documentElement.dataset['siteTheme'] = member.profile.theme;
    else if (!user && ready) document.documentElement.dataset['siteTheme'] = 'light';
  }, [user?.id, ready, member?.profile.theme]);
  return <AccountContext.Provider value={{ user, ready }}><SharedLogin accountId={ready ? user?.id ?? null : undefined} /><LiveUpdates accountId={ready ? user?.id ?? null : undefined} />{children}</AccountContext.Provider>;
}
export function useAccount() { return useContext(AccountContext); }
