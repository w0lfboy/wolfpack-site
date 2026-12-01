import "server-only";

import { get, put } from "@vercel/blob";

import { BLOB_PREFIX, type DocId } from "./documents";

/* Private Blob storage for engagement documents.
 *
 * Every object is written with access: "private", so none of them has a
 * publicly fetchable URL — reads require the store's read-write token, which
 * exists only as a server-side environment variable. The browser never sees a
 * blob URL; it asks our own download route, which checks the passcode cookie
 * and then streams the bytes through.
 *
 * Reads pass useCache: false. These objects are small and rarely fetched, and
 * a stale signature record would be worse than a slow one. */

export interface SignatureRecord {
  documentId: DocId;
  documentTitle: string;
  /** SHA-256 of the exact unsigned PDF the signer was shown. */
  sourceSha256: string;
  /** SHA-256 of the countersigned output, recorded after it was written. */
  signedSha256: string;
  signerName: string;
  signerTitle: string;
  signerEmail: string;
  signerOrganization: string;
  /** ISO 8601, UTC. */
  signedAt: string;
  ipAddress: string;
  userAgent: string;
  consentText: string;
}

const sourceKey = (id: DocId) => `${BLOB_PREFIX}/source/${id}.pdf`;
const signedKey = (id: DocId) => `${BLOB_PREFIX}/signed/${id}.pdf`;
const recordKey = (id: DocId) => `${BLOB_PREFIX}/signed/${id}.json`;

async function readBytes(key: string): Promise<Uint8Array | null> {
  try {
    const result = await get(key, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    return new Uint8Array(await new Response(result.stream).arrayBuffer());
  } catch {
    // get() reports a missing object by throwing in some versions and by
    // returning null in others; either way "not there" is not an error here.
    return null;
  }
}

export async function readSource(id: DocId): Promise<Uint8Array | null> {
  return readBytes(sourceKey(id));
}

export async function readSigned(id: DocId): Promise<Uint8Array | null> {
  return readBytes(signedKey(id));
}

export async function readRecord(id: DocId): Promise<SignatureRecord | null> {
  const bytes = await readBytes(recordKey(id));
  if (!bytes) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as SignatureRecord;
  } catch {
    return null;
  }
}

/** Writes the signed PDF. allowOverwrite stays at its default of false, so a
 *  second signing attempt on the same document fails loudly instead of
 *  quietly replacing an executed contract. */
export async function writeSigned(id: DocId, bytes: Uint8Array): Promise<void> {
  await put(signedKey(id), Buffer.from(bytes), {
    access: "private",
    contentType: "application/pdf",
    addRandomSuffix: false,
  });
}

export async function writeRecord(
  id: DocId,
  record: SignatureRecord,
): Promise<void> {
  await put(recordKey(id), JSON.stringify(record, null, 2), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
  });
}

/** Used by the sync script, which replaces source documents deliberately. */
export async function writeSource(id: DocId, bytes: Uint8Array): Promise<void> {
  await put(sourceKey(id), Buffer.from(bytes), {
    access: "private",
    contentType: "application/pdf",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}
