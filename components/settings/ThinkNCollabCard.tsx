"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Link2,
  Loader2,
  PlugZap,
  Unplug,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RoomOption {
  id: string;
  name: string;
}

interface MemberOption {
  id: string;
  name: string;
  email: string;
  role?: string;
}

export function ThinkNCollabCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connected, setConnected] = useState(false);
  const [mcpUrl, setMcpUrl] = useState("https://thinkncollab.com/mcp");
  const [apiToken, setApiToken] = useState("");
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [defaultRoomId, setDefaultRoomId] = useState<string>("");
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/integrations/thinkncollab");
        if (!res.ok) return;
        const data = (await res.json()) as {
          connected: boolean;
          mcpUrl: string;
          defaultRoomId: string | null;
          rooms: RoomOption[];
          warning?: string | null;
        };
        if (cancelled) return;
        setConnected(data.connected);
        setMcpUrl(data.mcpUrl || "https://thinkncollab.com/mcp");
        setDefaultRoomId(data.defaultRoomId ?? "");
        setRooms(data.rooms ?? []);
        if (data.warning) setError(data.warning);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!connected || !defaultRoomId) {
      return;
    }
    let cancelled = false;
    async function loadMembers() {
      const res = await fetch(
        `/api/integrations/thinkncollab/rooms/${encodeURIComponent(
          defaultRoomId
        )}/members`
      );
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as { members?: MemberOption[] };
      if (!cancelled) setMembers(data.members ?? []);
    }
    void loadMembers();
    return () => {
      cancelled = true;
    };
  }, [connected, defaultRoomId]);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setStatusMsg(null);

    try {
      const selectedRoom = rooms.find((r) => r.id === defaultRoomId);
      const res = await fetch("/api/integrations/thinkncollab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mcpUrl: mcpUrl.trim(),
          ...(apiToken.trim() ? { apiToken: apiToken.trim() } : {}),
          ...(defaultRoomId
            ? {
                defaultRoomId,
                defaultRoomName: selectedRoom?.name ?? defaultRoomId,
              }
            : {}),
        }),
      });

      const data = (await res.json()) as {
        connected?: boolean;
        rooms?: RoomOption[];
        defaultRoomId?: string | null;
        error?: string;
      };

      if (!res.ok || !data.connected) {
        throw new Error(data.error || "Could not connect to ThinkNCollab.");
      }

      setConnected(true);
      setApiToken("");
      setRooms(data.rooms ?? []);
      if (data.defaultRoomId) setDefaultRoomId(data.defaultRoomId);
      setStatusMsg(
        `Connected to ThinkNCollab (${(data.rooms ?? []).length} workspace room(s) found).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect ThinkNCollab."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRoomChange(newRoomId: string) {
    setDefaultRoomId(newRoomId);
    const roomObj = rooms.find((r) => r.id === newRoomId);
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/integrations/thinkncollab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultRoomId: newRoomId || null,
          defaultRoomName: roomObj?.name ?? null,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to save default workspace.");
      }
      setStatusMsg(`Default workspace set to "${roomObj?.name ?? newRoomId}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update workspace.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      await fetch("/api/integrations/thinkncollab", { method: "DELETE" });
      setConnected(false);
      setRooms([]);
      setMembers([]);
      setDefaultRoomId("");
      setStatusMsg("ThinkNCollab disconnected.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PlugZap className="h-4 w-4 text-indigo-400" />
              ThinkNCollab Workspace Integration (MCP)
            </CardTitle>
            <CardDescription className="mt-1">
              Connect your ThinkNCollab account so VINXA can create and assign
              tasks directly in your workspace room—both via live voice
              commands (&ldquo;Vinxa, assign this task to ...&rdquo;) and
              one-click sync.
            </CardDescription>
          </div>
          {connected && (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3 w-3" />
              Connected
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking ThinkNCollab connection...
          </div>
        ) : (
          <form onSubmit={handleConnect} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tnc-url">ThinkNCollab MCP URL</Label>
                <Input
                  id="tnc-url"
                  value={mcpUrl}
                  onChange={(e) => setMcpUrl(e.target.value)}
                  placeholder="https://thinkncollab.com/mcp"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tnc-token">
                  Personal Access Token{" "}
                  {connected ? "(leave blank to keep current)" : ""}
                </Label>
                <Input
                  id="tnc-token"
                  type="password"
                  value={apiToken}
                  onChange={(e) => setApiToken(e.target.value)}
                  placeholder={connected ? "••••••••••••" : "Paste your token"}
                  required={!connected}
                />
              </div>
            </div>

            {connected && rooms.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="tnc-room">Default Workspace (Room)</Label>
                <select
                  id="tnc-room"
                  value={defaultRoomId}
                  onChange={(e) => void handleRoomChange(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100"
                >
                  <option value="">Select a workspace room...</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {connected && defaultRoomId && members.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Users className="h-3.5 w-3.5 text-indigo-400" />
                  Room Members ({members.length}) — matched automatically when
                  assigning tasks
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => (
                    <Badge key={m.id} variant="outline">
                      {m.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="text-sm text-rose-400" role="alert">
                {error}
              </p>
            )}
            {statusMsg && (
              <p className="text-sm text-emerald-400" role="status">
                {statusMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={saving}>
                <Link2 className="h-4 w-4" />
                {saving
                  ? "Connecting..."
                  : connected
                  ? "Update / Refresh Rooms"
                  : "Connect & Load Workspaces"}
              </Button>

              {connected && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void handleDisconnect()}
                >
                  <Unplug className="h-4 w-4" />
                  Disconnect
                </Button>
              )}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
