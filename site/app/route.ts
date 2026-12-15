import { env } from "cloudflare:workers";
import { serve } from "../book/web.ts";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const config = env as typeof env & {
    RECIPE_OWNER?: string;
    RECIPE_OWNER_DIGEST?: string;
  };
  return serve(request, env.DB!, {
    email: config.RECIPE_OWNER,
    actor: config.RECIPE_OWNER_DIGEST,
  });
}
export const HEAD = GET;
