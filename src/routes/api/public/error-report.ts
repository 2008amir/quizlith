import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { accountCors, AccountError, requireAccount } from "@/lib/accounts.server";
import { logAnswerError } from "@/lib/error-log.server";

// The extension reports errors the server cannot see itself: no connection, time-outs,
// nothing detected on the page. Only a signed-in member's extension may report.

const schema = z.object({
  errors: z.array(z.object({
    stage: z.string().max(40).catch("extension"),
    message: z.string().min(1).max(500),
    detail: z.string().max(500).catch(""),
    host: z.string().max(200).catch(""),
    version: z.string().max(20).catch(""),
  })).min(1).max(30),
});

function json(request: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...accountCors(request) } });
}

export const Route = createFileRoute("/api/public/error-report")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: accountCors(request) }),
      POST: async ({ request }) => {
        let userId: string;
        try { userId = await requireAccount(request); }
        catch (error) { return json(request, { success: false }, error instanceof AccountError ? error.status : 503); }
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json(request, { success: false }, 400);
        for (const item of parsed.data.errors) {
          await logAnswerError({ userId, source: "extension", stage: item.stage, message: item.message, detail: item.detail, pageHost: item.host, extensionVersion: item.version });
        }
        return json(request, { success: true }, 200);
      },
    },
  },
});
