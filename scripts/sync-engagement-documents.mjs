/* Uploads the engagement's source PDFs into the private Blob store.
 *
 * The documents are built outside this repo (see ../GSR Pentest FY26-27), and
 * they must not live in public/ — anything under public/ is served without the
 * passcode. Keeping them in Blob also means a corrected document can be
 * re-published without a deploy.
 *
 *   node --env-file=.env.local scripts/sync-engagement-documents.mjs
 */

import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

import { put } from "@vercel/blob";

const PREFIX = "gsr-fy26-27";
const SOURCE_DIR = path.resolve(
  import.meta.dirname,
  "..",
  "..",
  "GSR Pentest FY26-27",
);

const DOCUMENTS = [
  ["sow", "Wolfpack_GSR_SOW_FY26-27.pdf"],
  ["roe", "Wolfpack_GSR_RulesOfEngagement_FY26-27.pdf"],
  ["access", "Wolfpack_GSR_Environment_Access_Request_FY26-27.pdf"],
  // GSR's own document, referenced by Section 10 of the Statement of Work.
  ["conduct", "GSR_Code_of_Conduct_v1.2.pdf"],
];

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error(
    "BLOB_READ_WRITE_TOKEN is not set. Run with --env-file=.env.local",
  );
  process.exit(1);
}

for (const [id, file] of DOCUMENTS) {
  const bytes = await readFile(path.join(SOURCE_DIR, file));
  const digest = createHash("sha256").update(bytes).digest("hex");

  /* allowOverwrite is deliberate here and nowhere else: re-running this script
     is how a corrected document gets published. Note that replacing a source
     document after it has been signed does NOT change the signed copy, and the
     digest on the signature certificate will no longer match this file. */
  const result = await put(`${PREFIX}/source/${id}.pdf`, bytes, {
    access: "private",
    contentType: "application/pdf",
    addRandomSuffix: false,
    allowOverwrite: true,
  });

  console.log(
    `${id.padEnd(7)} ${String(bytes.length).padStart(7)} bytes  sha256 ${digest.slice(0, 16)}…  ${result.pathname}`,
  );
}

console.log("\nSource documents synced.");
