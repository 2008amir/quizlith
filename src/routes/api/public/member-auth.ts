import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { credentialsSchema, newCredentialsSchema } from '@/lib/member-auth';
function headers(request: Request) {
  const origin = request.headers.get('Origin') ?? '';
  return { 'Access-Control-Allow-Origin': origin.startsWith('chrome-extension://') ? origin : 'null', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', Vary: 'Origin' };
}
export const Route = createFileRoute('/api/public/member-auth')({ server: { handlers: {
  OPTIONS: ({ request }) => new Response(null, { status: 204, headers: headers(request) }),
  POST: async ({ request }) => {
    const responseHeaders = headers(request);
    if (!request.headers.get('Origin')?.startsWith('chrome-extension://')) return Response.json({ success: false, error: 'This request is not allowed.' }, { status: 403, headers: responseHeaders });
    try {
      const body = z.object({ action: z.enum(['login', 'signup', 'forgot', 'logout']), email: z.string().optional(), password: z.string().optional() }).strict().parse(await request.json());
      const auth = await import('@/lib/member-auth.server');
      let result;
      if (body.action === 'logout') result = await auth.signOutMember();
      else if (body.action === 'forgot') result = await auth.requestMemberReset(z.email().parse(body.email));
      else { const credentials = (body.action === 'signup' ? newCredentialsSchema : credentialsSchema).parse({ email: body.email, password: body.password }); result = body.action === 'signup' ? await auth.signUpMember(credentials) : await auth.signInMember(credentials.email, credentials.password); }
      return Response.json(result, { headers: responseHeaders });
    } catch (error) { return Response.json({ success: false, error: error instanceof z.ZodError ? error.issues[0]?.message ?? 'Invalid details.' : error instanceof Error ? error.message : 'Sign-in could not be completed.' }, { status: 400, headers: responseHeaders }); }
  },
} } });
