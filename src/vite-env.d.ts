// The Vercel build sets this to "1" so the app renders in the browser instead of on a
// server that would need the database's private key. Lovable's build leaves it empty.
interface ImportMetaEnv {
  readonly VITE_CLIENT_ONLY: string;
}
