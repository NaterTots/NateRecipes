import { env } from "cloudflare:workers";
import { handle } from "./handler";
export async function POST(req: Request) {
  return handle(req, env.DB!, (env as any).RECIPE_OWNER);
}
