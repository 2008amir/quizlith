import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const submitRemovalFeedback = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      reason: z.enum(["appearance", "accuracy", "speed", "features", "other"]),
      details: z.string().trim().max(2000),
      name: z.string().trim().max(100).optional(),
      email: z.union([z.email().max(254), z.literal("")]).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let name = data.name || null;
    let email = data.email || null;
    if (!name || !email) {
      try {
        const { memberSession } = await import("./member-auth.server");
        const member = await memberSession();
        if (member) { name = name ?? member.name; email = email ?? member.email; }
      } catch { /* feedback is still saved without account details */ }
    }
    const { error } = await supabaseAdmin.from("extension_feedback").insert({ reason: data.reason, details: data.details, name, email });
    if (error) throw new Error("Your feedback could not be saved. Please try again.");
    return { success: true };
  });
