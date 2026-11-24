import { createHash } from "node:crypto";

/**
 * Hash of the caller's IP, used only for rate limiting. We never store raw IPs.
 * On Vercel the first hop of x-forwarded-for is the client.
 */
export function hashIp(headers: Headers, salt: string): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}
