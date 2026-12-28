import { createFileRoute } from "@tanstack/react-router";

import { parseSolveInput } from "@/lib/quiz";
import { accountCors, AccountError, requireAccount, solveForAccount, registerBrowser } from "@/lib/accounts.server";

// Called by the CBS Quiz Answers Chrome extension, which runs on other origins.

function json(request: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...accountCors(request) },
  });
}

export const Route = createFileRoute("/api/public/solve")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: accountCors(request) }),

      POST: async ({ request }) => {
        let userId: string;
        try { userId = await requireAccount(request); }
        catch (error) { return json(request, { success: false, error: error instanceof AccountError ? error.message : "Sign in to request answers." }, error instanceof AccountError ? error.status : 503); }
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json(request, { success: false, error: "A valid question is required." }, 400);
        }

        const parsed = parseSolveInput(body);
        if (!parsed.ok) {
          return json(request, { success: false, error: parsed.error }, 400);
        }

        try {
          const token = request.headers.get('X-CBS-Browser');
          if (!token) throw new AccountError('Reload the updated extension to load your browser allowance.', 400);
          const browserId = await registerBrowser(userId, token);
          const result = await solveForAccount(userId, parsed.input, request.signal, browserId, false, 'extension');
          if (result.success) {
            const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
            const { data: profile } = await supabaseAdmin.from('profiles').select('human_typing,typing_speed,cursor_moving,answer_box,error_notify').eq('id',userId).single();
            return json(request, { ...result, humanTyping: profile?.human_typing ?? true, typingSpeed: profile?.typing_speed ?? 1.5, cursorMoving: profile?.cursor_moving ?? true, answerBox: profile?.answer_box ?? true, errorNotify: profile?.error_notify ?? false },200);
          }
          return json(request, result, "status" in result ? result.status : 502);
        } catch (error) {
          return json(request, { success: false, error: error instanceof AccountError ? error.message : "Answer service unavailable." }, error instanceof AccountError ? error.status : 503);
        }
      },
    },
  },
});
