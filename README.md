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

## Vercel forwarding deployment

`vercel.json` makes Vercel a forwarding layer for the whole published app, including
pages, assets, server functions and extension endpoints. Vercel does not build or
run the app server and needs no database, session or AI secrets. Private keys,
member-cookie verification and member/admin checks stay in Lovable Cloud.

1. Publish changes in Lovable first. The forwarding destination is
   `https://bright-idea-garden-293.lovable.app` (never point it back to the Vercel domain).
2. Redeploy the repository on Vercel. Clear any dashboard overrides for Framework
   Preset, Install Command, Build Command and Output Directory so `vercel.json` is used.
3. Keep `quizlith.codebreakers.uk` assigned to the Vercel project. Do not also make
   it the Lovable primary domain: a redirect from the upstream back to Vercel would loop.
4. Test sign-in, support and the extension on the custom domain. Its cookies are
   separate from the old Lovable address, so sign in once on the custom domain.

Future app changes go live on Vercel when the Lovable app is published. Redeploy
Vercel only when the forwarding configuration changes. This is not a standalone
Vercel backend: availability depends on the published Lovable app.
