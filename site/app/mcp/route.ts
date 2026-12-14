import { env } from "cloudflare:workers";
import { handle } from "./handler";
export async function POST(req: Request) {
  const config = env as typeof env & {
    RECIPE_OWNER?: string;
    RECIPE_OWNER_DIGEST?: string;
  };
  return handle(req, env.DB!, {
    email: config.RECIPE_OWNER,
    actor: config.RECIPE_OWNER_DIGEST,
  });
}
