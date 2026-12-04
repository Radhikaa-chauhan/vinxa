import crypto from "node:crypto";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function SharedMeetingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const share = await prisma.shareLink.findUnique({
    where: { tokenHash },
    include: {
      session: {
        include: {
          speakers: true,
          segments: { orderBy: { seq: "asc" }, include: { speaker: true } },
          summary: true,
          decisions: { orderBy: { timestampMs: "asc" } },
          actionItems: { orderBy: { timestampMs: "asc" } },
          topics: { orderBy: { startMs: "asc" } },
        },
      },
    },
  });
  if (!share?.enabled || share.revokedAt || (share.expiresAt && share.expiresAt < new Date())) notFound();
  const session = share.session;
  const executive = Array.isArray(session.summary?.executive) ? session.summary.executive as string[] : [];
  return <main className="min-h-screen bg-zinc-950 px-5 py-12 text-zinc-100"><article className="mx-auto max-w-4xl space-y-8"><header><p className="text-xs uppercase tracking-[0.2em] text-zinc-500">VINXA shared notes</p><h1 className="mt-2 text-4xl font-semibold">{session.title}</h1><p className="mt-2 text-sm text-zinc-500">{session.type.replaceAll("_", " ")} · {session.language}</p></header>{session.summary && <section><h2 className="text-xl font-semibold">Summary</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-zinc-300">{executive.map((point) => <li key={point}>{point}</li>)}</ul><p className="mt-4 whitespace-pre-wrap text-zinc-300">{session.summary.detailed}</p></section>}{session.decisions.length > 0 && <section><h2 className="text-xl font-semibold">Decisions</h2><ul className="mt-3 space-y-2">{session.decisions.map((item) => <li key={item.id} className="rounded-lg border border-zinc-800 p-3">{item.text}</li>)}</ul></section>}{session.actionItems.length > 0 && <section><h2 className="text-xl font-semibold">Action items</h2><ul className="mt-3 space-y-2">{session.actionItems.map((item) => <li key={item.id} className="rounded-lg border border-zinc-800 p-3">{item.task}{item.owner ? ` · ${item.owner}` : ""}{item.deadline ? ` · ${item.deadline}` : ""}</li>)}</ul></section>}<section><h2 className="text-xl font-semibold">Transcript</h2><div className="mt-3 space-y-3">{session.segments.map((segment) => <p key={segment.id} className="border-l border-zinc-700 pl-3"><span className="mr-2 text-xs text-zinc-500">{new Date(segment.startMs).toISOString().slice(14, 19)}</span><span className="mr-2 font-medium text-zinc-300">{segment.speaker?.displayName ?? "Speaker"}</span><span className="text-zinc-200">{segment.text}</span></p>)}</div></section></article></main>;
}
