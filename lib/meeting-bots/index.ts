import { getServerEnv } from "@/lib/config/env";
import { recallProvider } from "./recall";
import type { MeetingBotProvider } from "./types";

export function getMeetingBotProvider(): MeetingBotProvider {
  const env = getServerEnv();
  if (env.RECALL_API_KEY || env.RECALL_WORKSPACE_VERIFICATION_SECRET) return recallProvider;
  return recallProvider;
}
