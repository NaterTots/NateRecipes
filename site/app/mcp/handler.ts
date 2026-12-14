import { call, type Owner } from "./service.ts";
import { tools } from "./domain.ts";
export async function handle(req: Request, db: D1Database, owner?: Owner) {
  const h = req.headers;
  if (
    h.has("origin") ||
    h.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json"
  )
    return new Response(null, { status: 403 });
  let body = "";
  const reader = req.body?.getReader(),
    decoder = new TextDecoder();
  if (reader)
    for (let bytes = 0; ;) {
      const { value, done } = await reader.read();
      if (done) break;
      if ((bytes += value.length) > 65536) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
  let rpc;
  try {
    rpc = JSON.parse(body + decoder.decode());
  } catch {
    return new Response(null, { status: 400 });
  }
  const { id = null, method, params } = rpc ?? {};
  const reply = (result: unknown) =>
    Response.json({ jsonrpc: "2.0", id, result });
  if (method === "server/discover")
    return reply({
      supportedVersions: ["2026-07-28"],
      capabilities: { tools: {} },
    });
  if (method === "initialize")
    return reply({
      protocolVersion: "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "nates-recipes", version: "3.0.0" },
    });
  if (method === "notifications/initialized")
    return new Response(null, { status: 202 });
  if (method === "tools/list") return reply({ tools });
  if (method !== "tools/call")
    return Response.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: "Unknown method" },
    });
  const data = await call(
    db,
    params?.name,
    params?.arguments,
    h,
    owner,
    new URL(req.url).origin,
  );
  return reply({
    content: [{ type: "text", text: JSON.stringify(data) }],
    structuredContent: data,
    isError: data.status !== "ok",
  });
}
