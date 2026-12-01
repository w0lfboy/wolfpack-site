import type { NextRequest } from "next/server";

import { documentById } from "../../../documents";
import { isUnlocked } from "../../../gate-lib";
import { readSigned, readSource } from "../../../store";

/* The only way a document leaves the Blob store.
 *
 * Nothing in the store is publicly reachable, so this handler is the whole
 * download path: it checks the passcode cookie, pulls the bytes server-side
 * and streams them back. A caller without the cookie gets a 404 rather than a
 * 401, so the response says nothing about whether the document exists. */

const notFound = () =>
  new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ doc: string }> },
) {
  if (!(await isUnlocked())) return notFound();

  const { doc: docParam } = await params;
  const doc = documentById(docParam);
  if (!doc) return notFound();

  const wantsSigned = request.nextUrl.searchParams.get("v") === "signed";
  if (wantsSigned && !doc.signable) return notFound();

  const bytes = wantsSigned ? await readSigned(doc.id) : await readSource(doc.id);
  if (!bytes) return notFound();

  const filename = `${doc.file}${wantsSigned ? "_Executed" : ""}.pdf`;
  const inline = request.nextUrl.searchParams.get("mode") === "view";

  return new Response(bytes as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-length": String(bytes.byteLength),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      // These are contracts: never let a cache or a crawler hold a copy.
      "cache-control": "private, no-store, max-age=0, must-revalidate",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow, noarchive",
    },
  });
}
