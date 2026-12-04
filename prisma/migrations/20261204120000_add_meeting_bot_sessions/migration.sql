CREATE TYPE "MeetingBotStatus" AS ENUM ('SCHEDULED', 'JOINING', 'WAITING_FOR_ADMISSION', 'RECORDING', 'STOPPING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

CREATE TABLE "MeetingBotSession" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "userId" UUID NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'recall',
  "providerBotId" TEXT,
  "meetingUrl" TEXT NOT NULL,
  "status" "MeetingBotStatus" NOT NULL DEFAULT 'SCHEDULED',
  "botName" TEXT NOT NULL,
  "failureReason" TEXT,
  "providerPayload" JSONB,
  "recordingId" TEXT,
  "recordingPath" TEXT,
  "startedAt" TIMESTAMP(3),
  "joinedAt" TIMESTAMP(3),
  "endedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MeetingBotSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MeetingBotSession_sessionId_key" ON "MeetingBotSession"("sessionId");
CREATE UNIQUE INDEX "MeetingBotSession_providerBotId_key" ON "MeetingBotSession"("providerBotId");
CREATE INDEX "MeetingBotSession_userId_status_idx" ON "MeetingBotSession"("userId", "status");
ALTER TABLE "MeetingBotSession" ADD CONSTRAINT "MeetingBotSession_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MeetingBotSession" ADD CONSTRAINT "MeetingBotSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MeetingBotEvent" (
  "id" TEXT NOT NULL,
  "botSessionId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MeetingBotEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MeetingBotEvent_botSessionId_createdAt_idx" ON "MeetingBotEvent"("botSessionId", "createdAt");
ALTER TABLE "MeetingBotEvent" ADD CONSTRAINT "MeetingBotEvent_botSessionId_fkey" FOREIGN KEY ("botSessionId") REFERENCES "MeetingBotSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
