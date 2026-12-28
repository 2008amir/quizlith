# CBS Quiz Answers

AI study assistant website and Chrome extension.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Vercel deployment

`vercel.json` makes Vercel build and serve this app's own pages. Only the secure
work — server functions under `/_serverFn/*` and the extension endpoints under
`/api/*` — is sent to the published Lovable app, which holds the database keys and
checks every member and admin.

The Vercel build sets `VITE_CLIENT_ONLY=1`, so the app renders in the browser and no
app code or private key runs on Vercel.

1. Publish changes in Lovable first. The forwarding destination is
   `https://bright-idea-garden-293.lovable.app` (never point it back to the Vercel domain).
2. Redeploy the repository on Vercel. Clear any dashboard overrides for Framework
   Preset, Install Command, Build Command and Output Directory so `vercel.json` is used.
3. Keep `quizlith.codebreakers.uk` assigned to the Vercel project. Do not also make
   it the Lovable primary domain: a redirect from the upstream back to Vercel would loop.
4. Test sign-in, support and the extension on the custom domain. Its cookies are
   separate from the old Lovable address, so sign in once on the custom domain.

Page changes reach Vercel when the repository is redeployed; account and answer
changes reach it when the Lovable app is published. Availability depends on the
published Lovable app.
