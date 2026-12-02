/**
 * MCP Streamable HTTP endpoint for PocketEdge agent-v2 read-only data tools (`pocketedge-data`).
 *
 * Auth: `Authorization: Bearer <Supabase access token>` for the signed-in PocketEdge user.
 *
 * Example — list tools (stateless; send a full JSON-RPC envelope in the POST body):
 *
 * ```bash
 * curl -sS -X POST "${ORIGIN}/api/mcp/data" \
 *   -H "Authorization: Bearer YOUR_SUPABASE_ACCESS_TOKEN" \
 *   -H "Content-Type: application/json" \
 *   -H "Accept: application/json, text/event-stream" \
 *   -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
 * ```
 */
import {
  handlePocketedgeDataMcpRequest,
  MCP_MAX_REQUEST_BODY_BYTES,
} from "@/lib/agent-v2/adapters/mcp";
import { isAgentV2Allowed } from "@/lib/agent-v2/access";
import { accessTokenFromRequest, pocketedgeUserFromRequest } from "@/lib/pocketedge/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function unauthorized(): Response {
  return new Response(JSON.stringify({ error: "unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

function forbidden(): Response {
  return new Response(JSON.stringify({ error: "forbidden" }), {
    status: 403,
    headers: { "Content-Type": "application/json" },
  });
}

function payloadTooLarge(): Response {
  return new Response(JSON.stringify({ error: "payload_too_large" }), {
    status: 413,
    headers: { "Content-Type": "application/json" },
  });
}

function requestBodyTooLarge(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const nbytes = Number(raw);
  return Number.isFinite(nbytes) && nbytes > MCP_MAX_REQUEST_BODY_BYTES;
}

async function withMcpAuth(request: Request): Promise<Response> {
  if (requestBodyTooLarge(request)) return payloadTooLarge();

  const user = await pocketedgeUserFromRequest(request);
  if (!user) return unauthorized();

  const accessToken = accessTokenFromRequest(request);
  if (!accessToken) return unauthorized();

  const allowed = await isAgentV2Allowed(user);
  if (!allowed) return forbidden();

  const ctx = {
    userId: user.id,
    accessToken,
    now: new Date(),
  };
  return handlePocketedgeDataMcpRequest(request, ctx);
}

export async function GET(request: Request): Promise<Response> {
  return withMcpAuth(request);
}

export async function POST(request: Request): Promise<Response> {
  return withMcpAuth(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return withMcpAuth(request);
}