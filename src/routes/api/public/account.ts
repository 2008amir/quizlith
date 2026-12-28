import { z } from "zod";
import { createFileRoute } from "@tanstack/react-router";
import {
  accountCors,
  AccountError,
  accountStats,
  requireAccount,
  requireAccountDetails,
  registerBrowser,
} from "@/lib/accounts.server";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: {
      PATCH: async ({ request }) => {
        try {
          const userId = await requireAccount(request);
          const preferences = z
            .object({
              theme: z.enum(["light", "dark", "glass"]).optional(),
              humanTyping: z.boolean().optional(),
              typingSpeed: z.number().refine((value) => [1, 1.5, 2, 2.5, 3].includes(value)).optional(),
              cursorMoving: z.boolean().optional(),
              answerBox: z.boolean().optional(),
              errorNotify: z.boolean().optional(),
            })
            .strict()
            .parse(await request.json());
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin
            .from("profiles")
            .update({
              ...(preferences.theme ? { theme: preferences.theme } : {}),
              ...(preferences.humanTyping !== undefined ? { human_typing: preferences.humanTyping } : {}),
              ...(preferences.typingSpeed !== undefined ? { typing_speed: preferences.typingSpeed } : {}),
              ...(preferences.cursorMoving !== undefined ? { cursor_moving: preferences.cursorMoving } : {}),
              ...(preferences.answerBox !== undefined ? { answer_box: preferences.answerBox } : {}),
              ...(preferences.errorNotify !== undefined ? { error_notify: preferences.errorNotify } : {}),
            })
            .eq("id", userId);
          if (error)
            throw new AccountError("Your settings could not be saved. Please retry.", 503);
          return Response.json({ success: true }, { headers: accountCors(request) });
        } catch (error) {
          return Response.json(
            {
              success: false,
              error: error instanceof AccountError ? error.message : "Invalid preferences.",
            },
            { status: error instanceof AccountError ? error.status : 400, headers: accountCors(request) },
          );
        }
      },
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: accountCors(request) }),
      GET: async ({ request }) => {
        try {
          const { userId, email } = await requireAccountDetails(request);
          const browserToken = await registerBrowser(userId, request.headers.get("X-CBS-Browser"));
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: preferences, error } = await supabaseAdmin
            .from("profiles")
            .select("theme,human_typing,typing_speed,cursor_moving,answer_box,error_notify,ai_provider")
            .eq("id", userId)
            .single();
          if (error)
            throw new AccountError("Your account settings could not be loaded. Please retry.", 503);
          return Response.json(
            {
              success: true,
              account: { id: userId, email },
              browserToken,
              preferences,
              usage: await accountStats(userId, browserToken),
            },
            { headers: accountCors(request) },
          );
        } catch (error) {
          return Response.json(
            {
              success: false,
              error: error instanceof AccountError ? error.message : "Account service unavailable.",
            },
            { status: error instanceof AccountError ? error.status : 503, headers: accountCors(request) },
          );
        }
      },
    },
  },
});
