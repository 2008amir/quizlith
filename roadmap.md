# Current work

## Direct Vercel hosting
- [x] Vercel builds and serves the app's own pages; only `/_serverFn/*` and `/api/*` go to the published Lovable app.
- [x] The Vercel build renders in the browser, so no private key is needed there; the Lovable build keeps server rendering.
- [x] Checked locally: the static build boots, sign-in through the proxy stores the session cookie, and the member dashboard loads.
- [x] 261 tests passed. Temporary test account removed.
- [ ] Owner deployment: publish Lovable changes, then redeploy Vercel and verify quizlith.codebreakers.uk.

## Vercel forwarding and live updates
- [x] Add data-free, access-controlled live notifications for members, admins and public plans.
- [x] Refresh visible information on notification and reconnect; keep private data behind existing checks.
- [x] Separate browser sessions verified member/admin messages, attachments, settings, counts, history, admin inbox and public plan creation/deletion without reload. Member message delivery measured 860 ms including save; this is not a universal latency guarantee.
- [x] Checked that anonymous clients cannot mint admin channels, read private tables or subscribe to guessed channels.

## Owner-dependent work
- [ ] Password-reset email delivery needs a verified sending domain.
- [ ] Google login and payments need the owner's provider setup when requested.
- [ ] Actual installed Chrome extension compatibility needs the owner's browser.
- [ ] Owner review of privacy policy and terms.
