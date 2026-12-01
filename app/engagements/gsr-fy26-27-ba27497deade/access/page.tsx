import type { Metadata } from "next";
import Link from "next/link";

import { WolfMark } from "../../../components/shared";
import { Gate } from "../../Gate";
import {
  completeness,
  emptyDraft,
  type AccessDraft,
  type AccessSubmission,
} from "../../access-form";
import { CLIENT_NAME, ENGAGEMENT_BASE, ENGAGEMENT_CODE } from "../../documents";
import { isUnlocked } from "../../gate-lib";
import { readAccessDraft, readAccessSubmission } from "../../store";
import { AccessForm } from "../AccessForm";

export const metadata: Metadata = {
  title: "Environment & Access Request — Wolfpack Security LLC",
  description: "This area requires a passcode.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export default async function AccessRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  if (!(await isUnlocked())) {
    const { e } = await searchParams;
    return <Gate error={e === "1"} />;
  }

  const [stored, submission] = await Promise.all([
    readAccessDraft<AccessDraft>(),
    readAccessSubmission<AccessSubmission>(),
  ]);
  const draft = stored ?? emptyDraft();
  const gaps = completeness(draft);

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

      <Link
        href={ENGAGEMENT_BASE}
        className="mt-12 inline-block font-mono text-[10.5px] tracking-[0.2em] text-stone-500 underline-offset-4 hover:text-accent hover:underline"
      >
        ← ENGAGEMENT DOCUMENTS
      </Link>

      <p className="mt-8 font-mono text-[11px] tracking-[0.25em] text-accent">
        {ENGAGEMENT_CODE}
      </p>
      <h1 className="mt-3.5 font-serif text-4xl font-light leading-tight text-stone-100">
        Environment &amp; access request
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-stone-400">
        What we need from {CLIENT_NAME} before testing begins. None of this is
        needed to sign the Statement of Work — it is the checklist for the week
        beforehand. Sections marked BLOCKING stop testing from starting.
      </p>

      {submission ? (
        <div className="mt-8 border-l-2 border-accent bg-accent-10 px-4 py-3.5">
          <p className="font-mono text-[10.5px] tracking-[0.2em] text-accent">
            RETURNED
          </p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-stone-300">
            Returned by{" "}
            <span className="text-stone-100">{submission.submittedBy}</span> on{" "}
            {new Date(submission.submittedAt).toLocaleString("en-US", {
              timeZone: "UTC",
              dateStyle: "long",
              timeStyle: "short",
            })}{" "}
            UTC. Editing below and returning again replaces it.
          </p>
          <a
            href={`${ENGAGEMENT_BASE}/download/access-completed`}
            className="mt-3 inline-block border border-accent/40 px-4 py-2 font-mono text-[11px] tracking-[0.18em] text-accent transition-colors hover:bg-accent-20"
          >
            DOWNLOAD COMPLETED COPY
          </a>
        </div>
      ) : stored ? (
        <p className="mt-8 border border-stone-800 bg-stone-900/40 px-4 py-3 text-[13.5px] text-stone-400">
          Draft saved{" "}
          {new Date(stored.savedAt).toLocaleString("en-US", {
            timeZone: "UTC",
            dateStyle: "long",
            timeStyle: "short",
          })}{" "}
          UTC. Not yet returned to Wolfpack.
        </p>
      ) : null}

      {gaps.outstanding.length > 0 ? (
        <p className="mt-6 font-mono text-[10.5px] tracking-[0.2em] text-stone-600">
          {gaps.outstanding.length} OUTSTANDING
          {gaps.blockingOutstanding.length > 0
            ? ` · ${gaps.blockingOutstanding.length} BLOCKING`
            : ""}
        </p>
      ) : (
        <p className="mt-6 font-mono text-[10.5px] tracking-[0.2em] text-stone-600">
          NOTHING OUTSTANDING
        </p>
      )}

      <AccessForm
        draft={draft}
        defaultName={submission?.submittedBy ?? "Jesse Shamrock"}
        defaultEmail={
          submission?.submittedByEmail ?? "jesse.shamrock@greenshieldrisk.com"
        }
        returnedAt={submission?.submittedAt ?? null}
      />

      <div className="mt-14 border-t border-stone-900 pt-6">
        <p className="font-mono text-[10.5px] leading-relaxed tracking-[0.14em] text-stone-700">
          WOLFPACK SECURITY LLC · HARRISONBURG, VIRGINIA · CONFIDENTIAL
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-stone-600">
          Passwords and credentials should come by a separate channel, not
          through this form.
        </p>
      </div>
    </main>
  );
}
