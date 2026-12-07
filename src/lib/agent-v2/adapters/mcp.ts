import { z, type ZodType } from "zod";

import { allTools } from "@/lib/agent-v2/registry";
import { fail, type AgentTool, type ToolContext, type ToolResult } from "@/lib/agent-v2/types";

export const POCKETEDGE_DATA_MCP = {
  name: "pocketedge-data",
  version: "1.0.0",
} as const;

/** POST bodies above this size are rejected (route + transport guard). */
export const MCP_MAX_REQUEST_BODY_BYTES = 256 * 1024;

/**
 * MCP `registerTool` accepts zod v4 schemas directly; keep the AgentTool input as-is
 * and use `z.toJSONSchema` only when a plain JSON Schema representation is needed.
 */
export function mcpInputSchemaForAgentTool<I extends ZodType>(input: I): I {
  return input;
}

/** JSON Schema view of a tool input (for adapters / inspection). */
export function mcpInputJsonSchema(input: ZodType): Record<string, unknown> {
  return z.toJSONSchema(input) as Record<string, unknown>;
}

/** Maps a PocketEdge `ToolResult` to MCP `tools/call` content (JSON text). */
export function toolResultToMcpCallResult(result: ToolResult): {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
} {
  const text = JSON.stringify(result);
  if (!result.ok) {
    return { content: [{ type: "text", text }], isError: true };
  }
  return { content: [{ type: "text", text }] };
}

/** Runs a single AgentTool and returns MCP call content (used by registerAgentTools and tests). */
export async function runAgentToolForMcp(
  tool: AgentTool,
  args: unknown,
  ctx: ToolContext,
): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }> {
  try {
    const result = await tool.execute(args as never, ctx);
    return toolResultToMcpCallResult(result);
  } catch {
    return toolResultToMcpCallResult(fail("Tool failed unexpectedly."));
  }
}

async function registerAgentTools(
  server: import("@modelcontextprotocol/sdk/server/mcp.js").McpServer,
  tools: AgentTool[],
  ctx: ToolContext,
): Promise<void> {
  for (const tool of tools) {
    const inputSchema = mcpInputSchemaForAgentTool(tool.input);
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema,
      },
      async (args: unknown) => runAgentToolForMcp(tool, args, ctx),
    );
  }
}

/** Builds a per-request MCP server wired to read-only PocketEdge agent tools. */
export async function buildPocketedgeDataMcpServer(
  ctx: ToolContext,
  tools: AgentTool[] = allTools(),
): Promise<import("@modelcontextprotocol/sdk/server/mcp.js").McpServer> {
  const { McpServer } = await import("@modelcontextprotocol/sdk/server/mcp.js");
  const server = new McpServer(
    { name: POCKETEDGE_DATA_MCP.name, version: POCKETEDGE_DATA_MCP.version },
    { capabilities: { tools: {} } },
  );
  await registerAgentTools(server, tools, ctx);
  return server;
}

/**
 * Stateless streamable HTTP: fresh transport + server per request (see MCP SDK notes).
 */
export async function handlePocketedgeDataMcpRequest(
  request: Request,
  ctx: ToolContext,
  tools: AgentTool[] = allTools(),
): Promise<Response> {
  const [{ WebStandardStreamableHTTPServerTransport }, server] = await Promise.all([
    import("@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"),
    buildPocketedgeDataMcpServer(ctx, tools),
  ]);
  // JSON responses (not SSE): every tool here is a short request/response call, and a fully
  // materialised body lets us close the per-request server without cutting off the reply.
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    maxRequestBodySize: MCP_MAX_REQUEST_BODY_BYTES,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(request);
    const body = await response.text();
    return new Response(body, { status: response.status, headers: response.headers });
  } finally {
    await server.close().catch(() => undefined);
    await transport.close().catch(() => undefined);
  }
}