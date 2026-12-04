import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api/auth-guard";
import { prisma } from "@/lib/db/prisma";
import { deletePrivateAudioPaths } from "@/lib/storage/audio";

/**
 * Permanently deletes all sessions, transcripts, intelligence, embeddings,
 * consent logs, chat history, processing jobs, and stored audio for the user.
 */
export async function DELETE() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const sessionsWithAudio = await prisma.session.findMany({
    where: { userId: auth.user.id, audioPath: { not: null } },
    select: { audioPath: true },
  });

  const audioPaths = sessionsWithAudio
    .map((s) => s.audioPath)
    .filter((p): p is string => Boolean(p));

  if (audioPaths.length > 0) {
    const storageRes = await deletePrivateAudioPaths(audioPaths);
    if (!storageRes.ok) {
      return NextResponse.json(
        {
          error: `Audio storage deletion failed (${storageRes.error}). Database records were preserved so deletion can be retried safely.`,
        },
        { status: 502 }
      );
    }
  }

  await prisma.$transaction([
    prisma.chatMessage.deleteMany({ where: { userId: auth.user.id } }),
    prisma.consentLog.deleteMany({ where: { userId: auth.user.id } }),
    prisma.processingJob.deleteMany({ where: { userId: auth.user.id } }),
    prisma.chunk.deleteMany({ where: { userId: auth.user.id } }),
    prisma.session.deleteMany({ where: { userId: auth.user.id } }),
  ]);

  return NextResponse.json({
    deleted: true,
    deletedAudioCount: audioPaths.length,
  });
}
