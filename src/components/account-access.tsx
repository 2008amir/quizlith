import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { SharedLogin } from '@/components/shared-login';
import type { MemberUser } from '@/lib/member-auth';
import { getMember } from '@/lib/member.functions';
const AccountContext = createContext<{ user: MemberUser | null; ready: boolean }>({ user: null, ready: false });
export function AccountProvider({ children, user }: { children: ReactNode; user: MemberUser | null }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    let active = true;
    if (user) {
      void getMember().then(member => {
        if (active && ['light', 'dark', 'glass'].includes(member.profile.theme)) document.documentElement.dataset['siteTheme'] = member.profile.theme;
      }).catch(() => {});
    } else if (ready) document.documentElement.dataset['siteTheme'] = 'light';
    return () => { active = false; };
  }, [user?.id, ready]);
  return <AccountContext.Provider value={{ user, ready }}><SharedLogin accountId={ready ? user?.id ?? null : undefined} />{children}</AccountContext.Provider>;
}
export function useAccount() { return useContext(AccountContext); }
