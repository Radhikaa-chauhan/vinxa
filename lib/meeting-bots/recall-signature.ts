import crypto from "node:crypto";
import { getServerEnv } from "@/lib/config/env";

export function verifyRecallSignature(rawBody: string, headers: Headers): boolean {
  const secret = getServerEnv().RECALL_WORKSPACE_VERIFICATION_SECRET;
  const webhookId = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!secret || !webhookId || !timestamp || !signatures) return false;
  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) return false;
  const encodedSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  let key: Buffer;
  try { key = Buffer.from(encodedSecret, "base64"); } catch { return false; }
  const signed = `${webhookId}.${timestamp}.${rawBody}`;
  const expected = crypto.createHmac("sha256", key).update(signed).digest("base64");
  return signatures.split(" ").some((entry) => {
    const [, value] = entry.split(",", 2);
    if (!value) return false;
    const a = Buffer.from(value);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}
