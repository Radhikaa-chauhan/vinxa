import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser, requireOwnedSession } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";

type Context = { params: Promise<{ id: string }> };
const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export async function GET(_request: NextRequest, context: Context) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!(await requireOwnedSession(id, auth.user.id))) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  const share = await prisma.shareLink.findUnique({ where: { sessionId: id } });
  return NextResponse.json({ enabled: Boolean(share?.enabled && !share.revokedAt), createdAt: share?.createdAt ?? null, revokedAt: share?.revokedAt ?? null });
}

export async function POST(request: NextRequest, context: Context) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!(await requireOwnedSession(id, auth.user.id))) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action === "disable") {
    const share = await prisma.shareLink.updateMany({ where: { sessionId: id }, data: { enabled: false } });
    return NextResponse.json({ enabled: false, updated: share.count > 0 });
  }
  if (body.action === "revoke") {
    await prisma.shareLink.deleteMany({ where: { sessionId: id } });
    return NextResponse.json({ enabled: false, revoked: true });
  }
  const token = crypto.randomBytes(32).toString("base64url");
  await prisma.shareLink.upsert({ where: { sessionId: id }, update: { tokenHash: hashToken(token), enabled: true, revokedAt: null }, create: { sessionId: id, tokenHash: hashToken(token), enabled: true } });
  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  return NextResponse.json({ enabled: true, url: `${origin}/shared/${token}` }, { status: 201 });
}
