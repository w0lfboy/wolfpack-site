import type { Metadata } from "next";

import { WolfMark } from "../../components/shared";
import { Gate } from "../Gate";
import {
  CLIENT_NAME,
  DOCUMENTS,
  ENGAGEMENT_BASE,
  ENGAGEMENT_CODE,
  type DocId,
} from "../documents";
import {
  completeness,
  type AccessDraft,
  type AccessSubmission,
} from "../access-form";
import { isUnlocked } from "../gate-lib";
import {
  readAccessDraft,
  readAccessSubmission,
  readRecord,
  type SignatureRecord,
} from "../store";
import { SignPanel } from "./SignPanel";

/* Says nothing about which client this is for. The metadata is identical
   whether or not the viewer holds the passcode, so naming them here would leak
   the one thing the gate exists to protect. */
export const metadata: Metadata = {
  title: "Engagement Documents — Wolfpack Security LLC",
  description: "This area requires a passcode.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
  openGraph: { title: "Engagement Documents — Wolfpack Security LLC" },
};

/* Chris Barks signs for GSR; Jesse Shamrock stays the day-to-day contact and
   is the one who returns the access request.
 *
 * Chris executed v1.1 on 7 December 2026. v1.2 corrects the insurance
 * paragraph, so those signature records were cleared from gsr-fy26-27/signed/
 * on 15 December 2026 to reopen signing. The executed v1.1 PDFs and their
 * signature records are kept under gsr-fy26-27/signed-v1.1/. */
const SIGNER_EMAIL = "chris.barks@greenshieldrisk.com";
const SIGNER_NAME = "Chris Barks";
const SIGNER_TITLE = "Chief Operating Officer";

function formatSignedAt(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: "UTC",
    dateStyle: "long",
    timeStyle: "short",
  });
}

function DocumentLinks({ id, signed }: { id: DocId; signed: boolean }) {
  const base = `${ENGAGEMENT_BASE}/download/${id}`;
  const suffix = signed ? "?v=signed" : "";
  const join = signed ? "&" : "?";
  return (
    <div className="mt-5 flex flex-wrap gap-3">
      <a
        href={`${base}${suffix}${join}mode=view`}
        target="_blank"
        rel="noreferrer"
        className="border border-stone-700 px-4 py-2.5 font-mono text-[11px] tracking-[0.18em] text-stone-300 transition-colors hover:border-accent hover:text-accent"
      >
        VIEW PDF
      </a>
      <a
        href={`${base}${suffix}`}
        className="border border-stone-800 px-4 py-2.5 font-mono text-[11px] tracking-[0.18em] text-stone-400 transition-colors hover:border-accent hover:text-accent"
      >
        DOWNLOAD
      </a>
    </div>
  );
}

function AccessStatus({
  submission,
  draft,
  outstanding,
  blocking,
}: {
  submission: AccessSubmission | null;
  draft: AccessDraft | null;
  outstanding: number | null;
  blocking: number | null;
}) {
  const formHref = `${ENGAGEMENT_BASE}/access`;

  return (
    <div className="mt-5">
      {submission ? (
        <div className="border-l-2 border-accent bg-accent-10 px-4 py-3.5">
          <p className="font-mono text-[10.5px] tracking-[0.2em] text-accent">
            RETURNED
          </p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-stone-300">
            Returned by{" "}
            <span className="text-stone-100">{submission.submittedBy}</span> on{" "}
            {formatSignedAt(submission.submittedAt)} UTC
            {outstanding ? `, with ${outstanding} item${outstanding === 1 ? "" : "s"} still outstanding` : ""}
            {blocking ? ` (${blocking} blocking)` : ""}.
          </p>
        </div>
      ) : draft ? (
        <p className="border border-stone-800 bg-stone-900/40 px-4 py-3 text-[13.5px] leading-relaxed text-stone-400">
          Draft saved {formatSignedAt(draft.savedAt)} UTC — not yet returned.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href={formHref}
          className="border border-accent/40 bg-accent-10 px-4 py-2.5 font-mono text-[11px] tracking-[0.18em] text-accent transition-colors hover:border-accent hover:bg-accent-20"
        >
          {submission ? "UPDATE THE FORM" : draft ? "CONTINUE THE FORM" : "COMPLETE ONLINE"}
        </a>
        {submission ? (
          <a
            href={`${ENGAGEMENT_BASE}/download/access-completed`}
            className="border border-stone-700 px-4 py-2.5 font-mono text-[11px] tracking-[0.18em] text-stone-300 transition-colors hover:border-accent hover:text-accent"
          >
            DOWNLOAD COMPLETED
          </a>
        ) : null}
      </div>
      <p className="mt-4 font-mono text-[10.5px] tracking-[0.16em] text-stone-600">
        OR USE THE BLANK COPY BELOW IF YOU PREFER WORD
      </p>
    </div>
  );
}

function SignedStamp({ record }: { record: SignatureRecord }) {
  return (
    <div className="mt-5 border-l-2 border-accent bg-accent-10 px-4 py-3.5">
      <p className="font-mono text-[10.5px] tracking-[0.2em] text-accent">
        EXECUTED
      </p>
      <p className="mt-2 text-[13.5px] leading-relaxed text-stone-300">
        Signed by <span className="text-stone-100">{record.signerName}</span>
        {record.signerTitle ? `, ${record.signerTitle}` : ""} on{" "}
        {formatSignedAt(record.signedAt)} UTC.
      </p>
      <p className="mt-2 font-mono text-[10.5px] leading-relaxed break-all text-stone-500">
        DOCUMENT SHA-256 {record.sourceSha256}
      </p>
    </div>
  );
}

export default async function EngagementPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; signed?: string; returned?: string }>;
}) {
  if (!(await isUnlocked())) {
    const { e } = await searchParams;
    return <Gate error={e === "1"} />;
  }

  const { signed: justSigned, returned: justReturned } = await searchParams;

  const [recordEntries, accessSubmission, accessDraft] = await Promise.all([
    Promise.all(
      DOCUMENTS.map(async (doc) => [doc.id, await readRecord(doc.id)] as const),
    ),
    readAccessSubmission<AccessSubmission>(),
    readAccessDraft<AccessDraft>(),
  ]);
  const records = Object.fromEntries(recordEntries) as Record<
    DocId,
    SignatureRecord | null
  >;
  const accessGaps = accessDraft ? completeness(accessDraft) : null;

  const outstanding = DOCUMENTS.filter((d) => d.signable && !records[d.id]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="flex items-center gap-3.5">
        <WolfMark size={40} />
        <div className="leading-tight">
          <span className="block font-mono text-xs font-medium tracking-[0.22em] text-stone-200">
            WOLFPACK
          </span>
          <span className="block font-mono text-xs tracking-[0.22em] text-stone-600">
            SECURITY LLC
          </span>
        </div>
      </div>

      <p className="mt-14 font-mono text-[11px] tracking-[0.25em] text-accent">
        {ENGAGEMENT_CODE}
      </p>
      <h1 className="mt-3.5 font-serif text-4xl font-light leading-tight text-stone-100">
        Engagement documents
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-stone-400">
        For {CLIENT_NAME}. Review each document, sign the two that need
        signing, and download your copies. Signed copies stay available here.
        These are version 1.2, issued 15 December 2026. They replace version
        1.1 in its entirety: the insurance paragraph now states Wolfpack’s
        actual cover, which version 1.1 overstated. Nothing else has changed.
        Because the wording differs, both documents need signing again.
      </p>
      <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-stone-500">
        Hard copies are on their way to you separately. Each document may be
        executed in counterparts, so signing here or on paper has the same
        effect — there is no need to do both.
      </p>

      {justSigned ? (
        <p
          role="status"
          className="mt-8 border border-accent/40 bg-accent-10 px-4 py-3.5 text-[13.5px] leading-relaxed text-accent-light"
        >
          Signature recorded. Your executed copy is ready to download below, and
          it stays available here whenever you need it again.
        </p>
      ) : null}

      {justReturned ? (
        <p
          role="status"
          className="mt-8 border border-accent/40 bg-accent-10 px-4 py-3.5 text-[13.5px] leading-relaxed text-accent-light"
        >
          Access request returned. The completed document is ready to download
          below, and you can reopen the form to update it at any point.
        </p>
      ) : null}

      <p className="mt-10 font-mono text-[10.5px] tracking-[0.2em] text-stone-600">
        {outstanding.length === 0
          ? "ALL DOCUMENTS EXECUTED"
          : `${outstanding.length} AWAITING SIGNATURE`}
      </p>

      <div className="mt-6 space-y-5">
        {DOCUMENTS.map((doc) => {
          const record = records[doc.id];
          return (
            <section
              key={doc.id}
              className="border border-stone-800 bg-stone-900/20 px-5 py-6 sm:px-7 sm:py-7"
            >
              <p className="font-mono text-[10px] tracking-[0.2em] text-stone-600">
                {doc.kind.toUpperCase()}
              </p>
              <h2 className="mt-2.5 font-serif text-2xl font-light leading-tight text-stone-100">
                {doc.title}
              </h2>
              <p className="mt-2.5 max-w-xl text-[14px] leading-relaxed text-stone-400">
                {doc.summary}
              </p>

              {record ? <SignedStamp record={record} /> : null}

              {doc.id === "access" ? (
                <AccessStatus
                  submission={accessSubmission}
                  draft={accessDraft}
                  outstanding={accessGaps?.outstanding.length ?? null}
                  blocking={accessGaps?.blockingOutstanding.length ?? null}
                />
              ) : null}

              <DocumentLinks id={doc.id} signed={Boolean(record)} />

              {record ? (
                <p className="mt-4 font-mono text-[10.5px] tracking-[0.16em] text-stone-600">
                  THE DOWNLOAD ABOVE IS THE EXECUTED COPY, CERTIFICATE INCLUDED
                </p>
              ) : null}

              {doc.signable && !record ? (
                <SignPanel
                  documentId={doc.id}
                  documentTitle={doc.title}
                  defaultEmail={SIGNER_EMAIL}
                  defaultName={SIGNER_NAME}
                  defaultTitle={SIGNER_TITLE}
                />
              ) : null}
            </section>
          );
        })}
      </div>

      <div className="mt-14 border-t border-stone-900 pt-6">
        <p className="font-mono text-[10.5px] leading-relaxed tracking-[0.14em] text-stone-700">
          WOLFPACK SECURITY LLC · HARRISONBURG, VIRGINIA · CONFIDENTIAL
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-stone-600">
          Questions before you sign? Reply to our email or call (804) 836-7898.
        </p>
      </div>
    </main>
  );
}
