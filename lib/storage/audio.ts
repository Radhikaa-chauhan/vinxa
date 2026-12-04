import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/config/env";

function getAdminStorageClient() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return {
    client: createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false } }
    ),
    bucket: env.SUPABASE_AUDIO_BUCKET || "vinxa-audio",
  };
}

/**
 * Uploads an audio file to the private Supabase storage bucket under `<userId>/<sessionId>/<filename>`.
 */
export async function uploadPrivateAudio(options: {
  userId: string;
  sessionId: string;
  filename: string;
  contentType: string;
  buffer: Buffer;
}): Promise<string | null> {
  const storage = getAdminStorageClient();
  if (!storage) return null;

  const safeName = options.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${options.userId}/${options.sessionId}/${safeName}`;

  const { error } = await storage.client.storage
    .from(storage.bucket)
    .upload(path, options.buffer, {
      contentType: options.contentType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Private audio upload failed: ${error.message}`);
  }

  return path;
}

/**
 * Deletes one or more stored audio paths from the private Supabase storage bucket.
 */
export async function deletePrivateAudioPaths(
  paths: string[]
): Promise<{ ok: boolean; error?: string }> {
  const cleanPaths = paths.filter(Boolean);
  if (cleanPaths.length === 0) return { ok: true };

  const storage = getAdminStorageClient();
  if (!storage) {
    return {
      ok: false,
      error: "Supabase storage admin credentials are not configured.",
    };
  }

  const { error } = await storage.client.storage
    .from(storage.bucket)
    .remove(cleanPaths);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
