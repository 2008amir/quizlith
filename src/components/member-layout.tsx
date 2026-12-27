import { Link, Outlet, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { signOut } from "@/lib/member-auth.functions";
import { useQueryClient, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  History,
  Sparkles,
  Gift,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  ArrowUpRight,
  ShieldCheck,
  LifeBuoy,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAccount } from "./account-access";
import { Brand } from "./public-layout";
import { memberQuery } from "@/lib/member.queries";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger } from "./ui/sheet";
import { adminAccessQuery } from '@/lib/admin.queries';
import { memberSupportUnreadQuery } from '@/lib/inbox.queries';
import { badgeText } from '@/lib/inbox';
const links = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/history", label: "Answer history", icon: History },
  { to: "/practice", label: "Test", icon: Sparkles },
  { to: "/refer", label: "Refer & earn", icon: Gift },
  { to: "/usage", label: "Usage", icon: BarChart3 },
  { to: "/billing", label: "Billing", icon: CreditCard },
  { to: "/support", label: "Support", icon: LifeBuoy },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;
export function useMember() {
  const { user } = useAccount();
  return useSuspenseQuery(memberQuery(user?.id ?? "")).data;
}
export function MemberLayout() {
  const member = useMember();
  const { user } = useAccount();
  const { data: admin } = useQuery(adminAccessQuery(user?.id ?? ''));
  const { data: support } = useQuery(memberSupportUnreadQuery(user?.id ?? ''));
  const unread = support?.unread ?? 0;
  const badge = (to: string) => to === '/support' && unread > 0 ? <span className="nav-badge" aria-label={`${unread} unread`}>{badgeText(unread)}</span> : null;
  const navigate = useNavigate();
  const router = useRouter();
  const logoutAccount = useServerFn(signOut);
  const [authError, setAuthError] = useState("");
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.documentElement.dataset["siteTheme"] = member.profile.theme;
  }, [member.profile.theme]);
  async function logout() {
    try {
      await client.cancelQueries();
      await logoutAccount();
      client.clear();
      document.documentElement.dataset["siteTheme"] = "light";
      await router.invalidate();
      await navigate({ to: "/auth", replace: true });
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Please retry."); }
  }
  return (
    <div className="member-shell text-foreground">
      <aside className="member-sidebar" aria-label="Study workspace">
        <div className="brand"><Brand /></div>
        <p className="nav-caption">WORKSPACE</p>
        <nav aria-label="Desktop member navigation">
          {links.map(item => <Link key={item.to} to={item.to} className="member-link" activeProps={{ className: "member-link active" }}><item.icon size={18} />{item.label}{badge(item.to)}</Link>)}
          {admin?.allowed && <Link to="/admin/dashboard" className="member-link"><ShieldCheck size={18} />Admin panel</Link>}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-plan"><p className="text-xs font-semibold">A little more room to learn.</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Explore an allowance that fits your practice.</p><Link to="/billing" className="mt-4 flex items-center justify-between text-xs font-semibold text-primary">Explore plans <ArrowUpRight size={15} /></Link></div>
          <Button variant="ghost" className="w-full justify-start text-muted-foreground" onClick={() => void logout()}><LogOut size={17} />Sign out</Button>
          {authError && <p role="alert" className="mt-2 text-xs text-destructive">{authError}</p>}
        </div>
      </aside>
      <div className="member-content">
        <header className="member-topbar">
          <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-5">
            <div className="min-w-0"><div className="lg:hidden"><Brand /></div><p className="workspace-label hidden lg:block">Your workspace <span>Make every question count.</span></p></div>
            <div className="flex items-center gap-3">
              <span className="hidden rounded-full bg-primary/8 px-4 py-2 text-xs font-medium text-primary sm:block">
                {member.stats.unlimited ? "Unlimited" : member.stats.remaining} answers available
              </span>
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" className="gap-2 rounded-xl lg:hidden">
                    <Menu size={17} />
                    Menu
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="flex flex-col bg-card">
                  <SheetTitle>Your study space</SheetTitle>
                  <SheetDescription>
                    All your study tools in one place.
                  </SheetDescription>
                  <nav aria-label="Member navigation" className="mt-6 grid gap-2">
                    {links.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setOpen(false)}
                        className="member-link"
                        activeProps={{ className: "member-link active" }}
                      >
                        <item.icon size={19} />
                        {item.label}
                        {badge(item.to)}
                      </Link>
                    ))}
                    {admin?.allowed && <Link to="/admin/dashboard" onClick={() => setOpen(false)} className="member-link"><ShieldCheck size={18} />Admin panel</Link>}
                  </nav>
                  <div className="mt-auto rounded-2xl bg-secondary p-5">
                    <p className="text-sm font-semibold">A little more room to learn.</p>
                    <Link
                      to="/billing"
                      onClick={() => setOpen(false)}
                      className="mt-3 flex items-center gap-2 text-sm text-primary"
                    >
                      Explore plans <ArrowUpRight size={16} />
                    </Link>
                  </div>
                  <Button variant="ghost" className="justify-start" onClick={() => void logout()}><LogOut size={17} /> Sign out</Button>
                  {authError && (
                    <p role="alert" className="text-sm text-destructive">
                      {authError}
                    </p>
                  )}
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </header>
        <main className="member-main">
          <Outlet />
        </main>
        <footer className="member-footer">
          <Link to="/about">About</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/contacts">Contacts</Link>
        </footer>
      </div>
    </div>
  );
}
export function MemberIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="page-intro mb-8">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">{description}</p>
    </div>
  );
}
export function MemberError({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <div className="p-8">
      <h1 className="font-display text-xl">Your study space couldn’t be loaded.</h1>
      <p className="mt-3 text-muted-foreground">Please retry, or return home.</p>
      <Button
        className="mt-5"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
      <Link to="/" className="ml-5 text-sm underline">
        Home
      </Link>
    </div>
  );
}
