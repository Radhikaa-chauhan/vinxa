export interface ThinkNCollabRoom {
  id: string;
  name: string;
}

export interface ThinkNCollabMember {
  id: string;
  name: string;
  email: string;
  role?: string;
}

export interface CreateThinkNCollabTaskInput {
  roomId: string;
  title: string;
  description?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  dueDate?: string; // YYYY-MM-DD
  assignee?: string;
}

interface McpJsonRpcResponse {
  jsonrpc?: string;
  id?: number | string;
  result?: {
    isError?: boolean;
    structuredContent?: unknown;
    content?: Array<{ type?: string; text?: string }>;
  };
  error?: {
    code?: number;
    message?: string;
  };
}

export const DEFAULT_THINKNCOLLAB_MCP_URL = "https://thinkncollab.com/mcp";

/**
 * Normalizes a ThinkNCollab MCP endpoint URL (defaults to https://thinkncollab.com/mcp).
 */
export function normalizeMcpUrl(raw?: string | null): string {
  const trimmed = raw?.trim();
  if (!trimmed) return DEFAULT_THINKNCOLLAB_MCP_URL;
  return trimmed.endsWith("/mcp")
    ? trimmed
    : `${trimmed.replace(/\/+$/, "")}/mcp`;
}

function extractMcpPayload(data: McpJsonRpcResponse): unknown {
  if (data.error) {
    throw new Error(
      `ThinkNCollab MCP error (${data.error.code ?? "unknown"}): ${
        data.error.message ?? "Request failed"
      }`
    );
  }

  const result = data.result;
  if (!result) return null;

  if (result.isError) {
    const errText = result.content?.[0]?.text ?? "MCP tool returned an error.";
    throw new Error(errText);
  }

  if (result.structuredContent !== undefined) {
    return result.structuredContent;
  }

  const text = result.content?.[0]?.text;
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Server-to-server JSON-RPC 2.0 call to ThinkNCollab's stateless Streamable HTTP MCP server.
 */
export async function callThinkNCollabMcp(
  mcpUrl: string,
  token: string,
  method: string,
  params: Record<string, unknown> = {},
  id = 1
): Promise<unknown> {
  const url = normalizeMcpUrl(mcpUrl);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "MCP-Protocol-Version": "2025-11-25",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params,
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(
      `ThinkNCollab MCP HTTP ${res.status}${bodyText ? `: ${bodyText}` : ""}`
    );
  }

  const json = (await res.json()) as McpJsonRpcResponse;
  return extractMcpPayload(json);
}

export async function listThinkNCollabRooms(
  mcpUrl: string,
  token: string
): Promise<ThinkNCollabRoom[]> {
  const payload = await callThinkNCollabMcp(
    mcpUrl,
    token,
    "tools/call",
    { name: "list_rooms", arguments: {} },
    1
  );

  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { rooms?: unknown[] } | null)?.rooms)
    ? (payload as { rooms: unknown[] }).rooms
    : [];

  return rawList
    .map((r) => {
      const rec = r as Record<string, unknown>;
      const id = String(rec.roomId ?? rec.id ?? "").trim();
      const name = String(rec.name ?? rec.title ?? id).trim();
      return id ? { id, name } : null;
    })
    .filter((r): r is ThinkNCollabRoom => r !== null);
}

export async function listThinkNCollabMembers(
  mcpUrl: string,
  token: string,
  roomId: string
): Promise<ThinkNCollabMember[]> {
  const payload = await callThinkNCollabMcp(
    mcpUrl,
    token,
    "tools/call",
    { name: "list_members", arguments: { roomId } },
    2
  );

  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { members?: unknown[] } | null)?.members)
    ? (payload as { members: unknown[] }).members
    : [];

  return rawList
    .map((m): ThinkNCollabMember | null => {
      const rec = m as Record<string, unknown>;
      const id = String(rec.id ?? rec.userId ?? "").trim();
      const name = String(rec.name ?? rec.email ?? id).trim();
      const email = String(rec.email ?? "").trim();
      const role = typeof rec.role === "string" ? rec.role : undefined;
      return id ? { id, name, email, role } : null;
    })
    .filter((m): m is ThinkNCollabMember => m !== null);
}

/**
 * Matches a spoken person name or email (e.g. "Omkar") to a ThinkNCollab room member.
 */
export function resolveMemberAssignee(
  members: ThinkNCollabMember[],
  rawOwner?: string | null
): string | undefined {
  const query = rawOwner?.trim();
  if (!query) return undefined;
  const lower = query.toLowerCase();

  const exact = members.find(
    (m) =>
      m.name.toLowerCase() === lower ||
      m.email.toLowerCase() === lower ||
      m.id === query
  );
  if (exact) return exact.name;

  const partial = members.find(
    (m) =>
      m.name.toLowerCase().includes(lower) ||
      lower.includes(m.name.toLowerCase()) ||
      m.email.toLowerCase().startsWith(lower)
  );
  return partial ? partial.name : query;
}

export function normalizeDueDateYyyyMmDd(
  rawDeadline?: string | null
): string | undefined {
  const trimmed = rawDeadline?.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().slice(0, 10);
}

export async function createThinkNCollabTask(
  mcpUrl: string,
  token: string,
  input: CreateThinkNCollabTaskInput
): Promise<{ taskId: string | null; raw: unknown }> {
  const args: Record<string, unknown> = {
    roomId: input.roomId,
    title: input.title.slice(0, 300),
  };

  if (input.description) {
    args.description = input.description.slice(0, 5000);
  }
  if (input.priority) {
    args.priority = input.priority;
  }
  if (input.dueDate) {
    args.dueDate = input.dueDate;
  }
  if (input.assignee) {
    args.assignee = input.assignee;
  }

  const payload = await callThinkNCollabMcp(
    mcpUrl,
    token,
    "tools/call",
    {
      name: "create_task",
      arguments: args,
    },
    3
  );

  const rec =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null;
  const taskObj =
    rec?.task && typeof rec.task === "object"
      ? (rec.task as Record<string, unknown>)
      : rec;
  const taskId =
    typeof taskObj?.id === "string"
      ? taskObj.id
      : typeof taskObj?.taskId === "string"
      ? taskObj.taskId
      : null;

  return { taskId, raw: payload };
}
