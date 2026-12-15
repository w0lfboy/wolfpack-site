import "server-only";

import { get, list, put } from "@vercel/blob";

/* Private Blob storage for inbound leads.
 *
 * Email is the notification; this is the record. If a notification bounces,
 * is filtered, or the mail provider is down, the lead is still here — which
 * is the whole reason the write happens before the send.
 *
 * access: "private" on every write. A lead carries a named individual, their
 * employer and what they are worried about, which is not something to leave
 * on a guessable public URL. One object per lead, so two submissions in
 * flight at once cannot clobber each other. */

export const LEADS_PREFIX = "leads";

export interface Lead {
  /** Optional ?via= tag from the link that was shared. "direct" when absent. */
  via: string;
  name: string;
  email: string;
  company: string;
  role: string;
  driver: string;
  timeline: string;
  notes: string;
  /** ISO 8601, UTC. */
  receivedAt: string;
  /** Best-effort, from the proxy headers. Empty when unavailable. */
  ipAddress: string;
  userAgent: string;
  /** Whether the notification email was accepted by the provider. */
  notified: boolean;
}

function keyFor(lead: Lead): string {
  /* Timestamp first so a plain lexical listing comes back in time order, and
     a random tail so two in the same millisecond cannot collide. */
  const stamp = lead.receivedAt.replace(/[:.]/g, "-");
  const tail = Math.random().toString(36).slice(2, 8);
  const via = lead.via.replace(/[^a-z0-9-]/gi, "").slice(0, 32) || "direct";
  return `${LEADS_PREFIX}/${via}/${stamp}-${tail}.json`;
}

export async function writeLead(lead: Lead): Promise<string> {
  const { pathname } = await put(keyFor(lead), JSON.stringify(lead, null, 2), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
  });
  return pathname;
}

/* Rewrite a lead already in the store, at the key writeLead returned.
 *
 * This exists because keyFor() mints a fresh random tail every call: writing
 * the same lead twice would leave two objects, and the stale first copy would
 * sit in the list still flagged as un-notified. Overwrite in place instead. */
export async function updateLead(pathname: string, lead: Lead): Promise<void> {
  await put(pathname, JSON.stringify(lead, null, 2), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/** Every lead, newest first. */
export async function readLeads(): Promise<Lead[]> {
  const { blobs } = await list({ prefix: `${LEADS_PREFIX}/`, limit: 1000 });

  const leads = await Promise.all(
    blobs.map(async (blob) => {
      try {
        /* A private blob has no publicly fetchable URL, so the listing's URL
           cannot simply be fetched — get() with access: "private" is the way
           in. useCache: false because a lead that arrived a minute ago must
           not be missing from this list. */
        const result = await get(blob.pathname, {
          access: "private",
          useCache: false,
        });
        if (!result || result.statusCode !== 200) return null;
        return JSON.parse(await new Response(result.stream).text()) as Lead;
      } catch {
        return null;
      }
    }),
  );

  return leads
    .filter((lead): lead is Lead => lead !== null)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}
