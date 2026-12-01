"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { appendSignatureCertificate } from "./certificate";
import {
  CLIENT_NAME,
  CONSENT_TEXT,
  ENGAGEMENT_BASE,
  ENGAGEMENT_CODE,
  documentById,
} from "./documents";
import {
  COOKIE,
  expectedToken,
  isUnlocked,
  safeEqual,
  tokenFor,
} from "./gate-lib";
import {
  readRecord,
  readSource,
  writeRecord,
  writeSigned,
  type SignatureRecord,
} from "./store";

export async function unlock(formData: FormData) {
  const expected = expectedToken();
  const entered = String(formData.get("passcode") ?? "").trim();

  /* No persistent rate limiter here, so a fixed delay on every attempt is what
     blunts online guessing. It also flattens any timing difference between a
     missing passcode and a wrong one. */
  await new Promise((resolve) => setTimeout(resolve, 400));

  if (!expected || !safeEqual(tokenFor(entered), expected)) {
    redirect(`${ENGAGEMENT_BASE}?e=1`);
  }

  (await cookies()).set(COOKIE, expected, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: ENGAGEMENT_BASE,
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect(ENGAGEMENT_BASE);
}

export type SignState = { error?: string };

const MAX_SIGNATURE_BYTES = 2_000_000;

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function decodeSignature(dataUrl: string): Uint8Array | null {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.length < 1_000 || bytes.length > MAX_SIGNATURE_BYTES) return null;
  return new Uint8Array(bytes);
}

/** Best-effort client address. Vercel sets x-forwarded-for; the left-most entry
 *  is the client as seen by the edge. Recorded for the audit trail only. */
async function clientAddress(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return h.get("x-real-ip") ?? "unknown";
}

export async function signDocument(
  _prev: SignState,
  formData: FormData,
): Promise<SignState> {
  /* Authorization is re-checked here rather than inherited from the page:
     a server action is a callable endpoint, and rendering behind the gate
     says nothing about who invoked it. */
  if (!(await isUnlocked())) {
    return { error: "Your session has expired. Reload the page and re-enter the passcode." };
  }

  const doc = documentById(String(formData.get("documentId") ?? ""));
  if (!doc || !doc.signable) {
    return { error: "That document cannot be signed here." };
  }

  const signerName = String(formData.get("signerName") ?? "").trim();
  const signerTitle = String(formData.get("signerTitle") ?? "").trim();
  const signerEmail = String(formData.get("signerEmail") ?? "").trim();
  const consent = formData.get("consent") === "on";
  const signature = decodeSignature(String(formData.get("signature") ?? ""));

  if (signerName.length < 2 || signerName.length > 120) {
    return { error: "Enter the full legal name of the person signing." };
  }
  if (signerTitle.length < 2 || signerTitle.length > 120) {
    return { error: "Enter the signer's title." };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(signerEmail) || signerEmail.length > 160) {
    return { error: "Enter a valid email address for the signer." };
  }
  if (!consent) {
    return { error: "Tick the consent box to sign electronically." };
  }
  if (!signature) {
    return { error: "Draw your signature in the box before submitting." };
  }

  if (await readRecord(doc.id)) {
    return {
      error: `The ${doc.title} has already been signed. Reload the page to download the executed copy.`,
    };
  }

  const source = await readSource(doc.id);
  if (!source) {
    return {
      error: "The source document could not be loaded. Contact Wolfpack before signing.",
    };
  }

  const h = await headers();
  const pending: Omit<SignatureRecord, "signedSha256"> = {
    documentId: doc.id,
    documentTitle: doc.title,
    sourceSha256: sha256(source),
    signerName,
    signerTitle,
    signerEmail,
    signerOrganization: CLIENT_NAME,
    signedAt: new Date().toISOString(),
    ipAddress: await clientAddress(),
    userAgent: (h.get("user-agent") ?? "unknown").slice(0, 300),
    consentText: CONSENT_TEXT,
  };

  let signed: Uint8Array;
  try {
    signed = await appendSignatureCertificate(source, {
      documentTitle: doc.title,
      engagementCode: ENGAGEMENT_CODE,
      clientName: CLIENT_NAME,
      record: pending,
      signatureImage: signature,
    });
  } catch {
    return { error: "The signature could not be applied. Please try again." };
  }

  try {
    /* allowOverwrite is false in writeSigned, so a concurrent second submission
       fails here instead of replacing an executed contract. */
    await writeSigned(doc.id, signed);
  } catch {
    return {
      error: `The ${doc.title} has already been signed. Reload the page to download the executed copy.`,
    };
  }

  await writeRecord(doc.id, { ...pending, signedSha256: sha256(signed) });

  redirect(`${ENGAGEMENT_BASE}?signed=${doc.id}`);
}
