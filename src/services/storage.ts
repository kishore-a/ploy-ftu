/**
 * Supabase Storage adapter. fal URLs expire, so every generated image is downloaded
 * and re-uploaded to the public `assets` bucket.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { ProviderError, withTimeout, type StorageProvider } from "./types";

const BUCKET = "assets";

export function createSupabaseStorage(db: SupabaseClient): StorageProvider {
  return {
    async copyFromUrl(srcUrl, path) {
      const res = await withTimeout(fetch(srcUrl), 30_000, "downloading image");
      if (!res.ok) throw new ProviderError("upstream", `download failed (${res.status})`);
      const contentType = res.headers.get("content-type") ?? "image/png";
      const bytes = new Uint8Array(await res.arrayBuffer());

      const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType, upsert: true });
      if (error) throw new ProviderError("upstream", `upload failed: ${error.message}`);
      return { path, publicUrl: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
    },
  };
}
