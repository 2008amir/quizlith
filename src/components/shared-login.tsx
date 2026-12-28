import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
// Talks to the installed extension's website-scoped script. The website and the extension
// share the member's sign-in through the website itself, so only appearance preferences and
// "the account changed" notices travel here: never credentials.
const CHANNEL = "cbs-account-bridge";
export function SharedLogin({ accountId }: { accountId: string | null | undefined }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const post = useRef<(action: string, preferences?: unknown) => void>(() => {});
  useEffect(() => {
    const nonce = crypto.randomUUID();
    post.current = (action, preferences) =>
      window.postMessage(
        {
          channel: CHANNEL,
          nonce,
          direction: "website",
          action,
          ...(preferences !== undefined ? { preferences } : {}),
        },
        window.location.origin,
      );
    const receive = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (event.data?.channel === "cbs-account-ready") {
        post.current("HELLO");
        return;
      }
      if (
        event.data?.channel !== CHANNEL ||
        event.data?.direction !== "extension" ||
        event.data?.nonce !== nonce ||
        !["PREFERENCES", "ACCOUNT_CHANGED"].includes(event.data?.action)
      )
        return;
      if (event.data.action === "ACCOUNT_CHANGED") {
        void router.invalidate();
        void queryClient.invalidateQueries({ queryKey: ["member"] });
        return;
      }
      const theme = event.data.preferences?.theme;
      if (["light", "dark", "glass"].includes(theme))
        document.documentElement.dataset["siteTheme"] = theme;
      void queryClient.invalidateQueries({ queryKey: ["member"] });
    };
    const preferences = (event: Event) =>
      post.current("SET_PREFERENCES", (event as CustomEvent).detail);
    const refreshAnswers = () => {
      if (document.visibilityState !== "visible") return;
      void router.invalidate();
      for (const key of ["member", "history", "usage", "referrals"]) void queryClient.invalidateQueries({ queryKey: [key] });
    };
    window.addEventListener("focus", refreshAnswers);
    document.addEventListener("visibilitychange", refreshAnswers);
    window.addEventListener("message", receive);
    window.addEventListener("cbs-preferences-saved", preferences);
    post.current("HELLO");
    return () => {
      post.current = () => {};
      window.removeEventListener("focus", refreshAnswers);
      document.removeEventListener("visibilitychange", refreshAnswers);
      window.removeEventListener("message", receive);
      window.removeEventListener("cbs-preferences-saved", preferences);
    };
  }, [queryClient, router]);
  const known = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (accountId === undefined) return;
    if (known.current !== undefined && known.current !== accountId) post.current("ACCOUNT_CHANGED");
    known.current = accountId;
  }, [accountId]);
  return null;
}
