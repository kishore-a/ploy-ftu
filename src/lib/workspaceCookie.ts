import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { Repos, Workspace } from "@/db/types";

/**
 * No login: an httpOnly cookie holds a random session secret (NOT the workspace id, which appears in
 * URLs and storage paths). The DB stores only sha256(secret), so neither a leaked id nor a DB dump
 * lets someone take over a session.
 */
export const SESSION_COOKIE = "ploy_session";

export const hashSessionSecret = (secret: string) => createHash("sha256").update(secret).digest("hex");
export const newSessionSecret = () => randomBytes(32).toString("base64url");

/** The workspace for the current visitor, or null. */
export async function currentWorkspace(repos: Repos): Promise<Workspace | null> {
  const secret = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!secret || secret.length < 20 || secret.length > 100) return null;
  return repos.workspaces.getBySessionHash(hashSessionSecret(secret));
}

export async function writeSessionSecret(secret: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, secret, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
