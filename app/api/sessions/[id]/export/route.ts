import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { generateSessionMarkdown } from "@/lib/export/markdown";
import { generateSessionPdf } from "@/lib/export/pdf";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const format = request.nextUrl.searchParams.get("format") === "pdf" ? "pdf" : "md";

  const session = await prisma.session.findFirst({
    where: { id, userId: auth.user.id },
    include: {
      summary: true,
      decisions: { orderBy: { timestampMs: "asc" } },
      actionItems: { orderBy: { timestampMs: "asc" } },
      topics: { orderBy: { startMs: "asc" } },
      segments: {
        orderBy: { seq: "asc" },
        include: { speaker: { select: { displayName: true } } },
      },
    },
  });

  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const safeFilename = session.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "vinxa-session";

  if (format === "pdf") {
    const pdfBytes = generateSessionPdf(session);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}.pdf"`,
      },
    });
  }

  const markdown = generateSessionMarkdown(session);
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}.md"`,
    },
  });
}
