"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  COOKIE,
  LEADS_BASE,
  expectedToken,
  safeEqual,
  tokenFor,
} from "./gate-lib";

export async function unlockLeads(formData: FormData) {
  const expected = expectedToken();
  const entered = String(formData.get("passcode") ?? "").trim();

  /* Fixed delay on every attempt, matching the other gates: it blunts online
     guessing and flattens the timing difference between an unset passcode and
     a wrong one. */
  await new Promise((resolve) => setTimeout(resolve, 400));

  if (!expected || !safeEqual(tokenFor(entered), expected)) {
    redirect(`${LEADS_BASE}?e=1`);
  }

  (await cookies()).set(COOKIE, expected, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: LEADS_BASE,
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect(LEADS_BASE);
}
