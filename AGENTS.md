<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The Chrome extension source lives in `CBS-quiz-answers/`; its server address is set in `CBS-quiz-answers/config.js` and the first content-script `matches` entry of `manifest.json`. The pages opened on install and uninstall use the separate `CBS_SITE_URL` in the same file. Why: one place to change when the published address changes.
- After any change to the extension, rebuild `public/cbs-quiz-answers.zip` from that folder (without `test.html`). Why: the site's download button serves that file.
- The extension calls `src/routes/api/public/solve.ts`; the web page calls the `solveQuiz` server function; both share `src/lib/solve.server.ts` and the rules in `src/lib/quiz.ts`. Why: one answer pipeline for both callers.
- `CBS-quiz-backend/` is the retired local Express server, kept for reference only; do not extend it.
- AI answers come from the providers' own APIs (Gemini, OpenAI, OpenRouter, Groq) with keys in project secrets named `<PROVIDER>_API_KEY`; the Gemini essay and MCQ models are chosen by an admin and stored in `ai_settings` (choices in `src/lib/ai-models.ts`); optional `<PROVIDER>_MODEL` overrides the other providers' model. Do not route answers through the Lovable AI Gateway. Why: the user chose their own provider keys.

- The user left Lovable Auth for app-owned email/password accounts in Lovable Cloud; do not move sign-in back. Keep the generated Lovable Auth files and `/api/auth` unused; use `src/lib/member-auth.*` and `/api/public/member-auth` for the new sign-in. Why: the user explicitly wants the original in-app password forms.
- Private member data is service-role-only and reached after verifying the app-owned encrypted cookie and session version; never use `requireSupabaseAuth` or browser Cloud clients for member data. Why: Lovable Auth accounts must not access the replacement accounts.
- The extension holds no credentials: it calls `/api/public/*` with the website's sign-in cookie (`credentials: 'include'`, covered by `host_permissions`), and those routes refuse any `Origin` that is not the extension. Why: Manifest V3 disallows remote code and private sessions must stay in HTTP-only cookies.
- All answer entry points authenticate the caller and use accounts.server.ts for atomic server-owned reservations; only successful answers count, daily boundaries are UTC, and clients cannot modify counts. Why: popup, shortcuts and website must share one enforced allowance.

- Browser allowance identifiers are issued by the server, retained across extension sign-out, and sent on every extension account/solve call; website solves use an HTTP-only cookie. Why: account switching must not reset the server-owned browser allowance.

- Member website data lives in `member.*` and membership credit rules in service-role-only SQL reservations; public tests use server-issued HTTP-only visitor identifiers. Why: histories and allowances must persist and cannot be changed by clients.
- The website/extension content-script bridge is restricted to the configured website and top frame and carries only preferences and account-changed notices, never credentials. Why: sign-in is shared through the website cookie, so nothing secret needs to cross pages.

- Appearance and AI selection persist on profiles; extension changes use the authenticated account endpoint and website-scoped preference bridge, with local storage as its view cache. Why: both surfaces must show one account preference.
- Admin pages live under `/admin`; every private admin server operation verifies the app-owned member session and a service-role-only `member_roles` row before reading other users or writing billing/wallet records. Why: hosted identity and ordinary member accounts must not reach administrator data.
- Billing prices/features persist in `billing_plans`; wallet entries are manual records, not bank transfers or subscription grants. Why: one editable price source and an auditable ledger without inventing payment processing.

- Member session cookies are unpartitioned on published hosts and partitioned in previews; upgrades preserve verified old sessions and shared sign-out markers prevent legacy restoration. Why: the website and host-permitted extension must share one HTTP-only session.
- Images the app shows are files inside the project (`src/assets` or `public`), not CDN asset pointers. Why: the user also deploys the project outside Lovable.

- Vercel builds and serves the app's own static pages; only `/_serverFn/*` and `/api/*` are rewritten to the published Lovable origin, and the Vercel build sets `VITE_CLIENT_ONLY=1` so the app renders in the browser. Why: Vercel never holds a private key, while sessions, role verification and privileged data stay in Lovable Cloud.
- Live changes use data-free private Broadcast doorbells, authorized by short-lived random topics issued from verified member sessions and current roles; browser clients only refetch through existing server functions. Why: app-owned accounts must not gain direct access to private tables or publish forged changes.

- Failed answers are recorded in the service-role-only `answer_errors` table through `src/lib/error-log.server.ts`: the server logs its own failures, and the extension reports the ones the server cannot see to `/api/public/error-report`. Why: the admin error log must show every failure, including lost connections.
- A busy or slow AI model is raced against the provider's backup models in `src/lib/solve.server.ts` rather than waited out. Why: one overloaded model must not fail or delay an answer.
