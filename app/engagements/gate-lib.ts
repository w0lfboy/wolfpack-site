import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { ENGAGEMENT_BASE } from "./documents";

/* Passcode gate for the engagement portal.
 *
 * Same shape as the proposal gate, with its own secret: the proposal is a
 * sales document and this one executes a contract, so a leaked proposal
 * passcode must not reach the signing portal.
 *
 * The cookie holds a hash of the passcode, never the passcode. Rotating
 * ENGAGEMENT_PASSCODE therefore invalidates every cookie already issued. If
 * the variable is unset the gate denies everyone — a missing secret must not
 * expose a contract. */

export const COOKIE = "wp_gsr_engagement";

export function tokenFor(passcode: string): string {
  return createHash("sha256")
    .update(`wolfpack:gsr-engagement-fy26-27:${passcode}`)
    .digest("hex");
}

/** The token a valid cookie must carry, or null when no passcode is set. */
export function expectedToken(): string | null {
  const passcode = process.env.ENGAGEMENT_PASSCODE;
  if (!passcode) return null;
  return tokenFor(passcode);
}

/** Constant-time compare. Both arguments are hex digests of equal length. */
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

/** Throws unless the caller holds a valid gate cookie. Every server action and
 *  route handler calls this itself — rendering behind the gate is not
 *  authorization, because actions can be invoked directly. */
export async function requireUnlocked(): Promise<void> {
  if (!(await isUnlocked())) {
    throw new Error("Not authorized for this engagement.");
  }
}

export { ENGAGEMENT_BASE };
