import { createServerFn } from "@tanstack/react-start";

import { parseSolveInput } from "./quiz";
import { solveForAccount, websiteBrowser } from "./accounts.server";
import { requireMemberAuth } from "@/lib/member-auth.middleware";

export const solveQuiz = createServerFn({ method: "POST" })
  .middleware([requireMemberAuth])
  .inputValidator((data: unknown) => {
    const parsed = parseSolveInput(data);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.input;
  })
  .handler(async ({ data, context }) => solveForAccount(context.userId, data, undefined, await websiteBrowser(context.userId)));
