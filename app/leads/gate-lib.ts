import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/* Passcode gate for the internal leads list.
 *
 * Same shape as the proposal and engagement gates, with its own secret. The
 * other two are handed to clients; this one is ours, and a client passcode
 * must never open a page listing every inbound lead.
 *
 * The cookie holds a hash, never the passcode, so rotating LEADS_PASSCODE
 * invalidates every cookie already issued. An unset variable denies everyone. */

export const COOKIE = "wp_leads";
export const LEADS_BASE = "/leads";

export function tokenFor(passcode: string): string {
  return createHash("sha256")
    .update(`wolfpack:leads:${passcode}`)
    .digest("hex");
}

export function expectedToken(): string | null {
  const passcode = process.env.LEADS_PASSCODE;
  if (!passcode) return null;
  return tokenFor(passcode);
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function isUnlocked(): Promise<boolean> {
  const expected = expectedToken();
  if (!expected) return false;
  const presented = (await cookies()).get(COOKIE)?.value;
  if (!presented) return false;
  return safeEqual(presented, expected);
}
