import "server-only";
import { cookies } from "next/headers";

/** No login: an httpOnly cookie holds the workspace id (one FTU run). */
export const WORKSPACE_COOKIE = "ploy_ws";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readWorkspaceId(): Promise<string | null> {
  const value = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

export async function writeWorkspaceId(id: string): Promise<void> {
  (await cookies()).set(WORKSPACE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearWorkspaceId(): Promise<void> {
  (await cookies()).delete(WORKSPACE_COOKIE);
}
