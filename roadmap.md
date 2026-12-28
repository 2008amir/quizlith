# Current work

## Direct Vercel hosting
- [ ] Serve the original app directly on Vercel rather than forwarding the published HTML; waiting for the owner to choose independent hosting or Cloud for secure requests only.
- [ ] Preserve the original sign-in pages, private access checks and existing account data during the hosting change.

## Vercel forwarding and live updates
- [x] Forward all Vercel requests to the published Lovable app without private Vercel keys; forwarding configuration tested.
- [x] Add data-free, access-controlled live notifications for members, admins and public plans.
- [x] Refresh visible information on notification and reconnect; keep private data behind existing checks.
- [x] All 245 tests passed. Separate browser sessions verified member/admin messages, attachments, settings, counts, history, admin inbox and public plan creation/deletion without reload. Member message delivery measured 860 ms including save; this is not a universal latency guarantee.
- [x] Checked that anonymous clients cannot mint admin channels, read private tables or subscribe to guessed channels. Temporary accounts, messages, answer, plan and attachment removed.
- [ ] Owner deployment: publish Lovable changes, then redeploy Vercel and verify the real domain.

## Owner-dependent work
- [ ] Password-reset email delivery needs a verified sending domain.
- [ ] Google login and payments need the owner's provider setup when requested.
- [ ] Actual installed Chrome extension compatibility needs the owner's browser.
- [ ] Owner review of privacy policy and terms.
