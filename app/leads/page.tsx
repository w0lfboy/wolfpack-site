import type { Metadata } from "next";

import { WolfMark } from "../components/shared";
import { readLeads, type Lead } from "../start/store";
import { unlockLeads } from "./actions";
import { isUnlocked } from "./gate-lib";

export const metadata: Metadata = {
  title: "Leads — Wolfpack Security LLC",
  description: "This area requires a passcode.",
  robots: { index: false, follow: false, nocache: true },
};

/* Always render fresh. A cached leads list is a missed lead. */
export const dynamic = "force-dynamic";

function Gate({ error, unset }: { error?: boolean; unset?: boolean }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16 sm:px-6">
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

      <h1 className="mt-12 font-serif text-3xl font-light leading-tight text-stone-200">
        Leads are <span className="text-accent">passcode protected.</span>
      </h1>

      {unset ? (
        <p className="mt-4 border border-accent-dark bg-accent-10 px-4 py-3.5 text-[14px] leading-relaxed text-accent-light">
          LEADS_PASSCODE is not set on this deployment, so nothing can open
          this page. Set it in the project&rsquo;s environment variables and
          redeploy.
        </p>
      ) : null}

      <form action={unlockLeads} className="mt-8">
        <label
          htmlFor="passcode"
          className="block font-mono text-[10.5px] tracking-[0.2em] text-stone-500"
        >
          PASSCODE
        </label>
        <input
          id="passcode"
          name="passcode"
          type="password"
          required
          autoFocus
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error || undefined}
          className={`mt-2 w-full border bg-stone-900/40 px-4 py-3 font-mono text-sm tracking-wider text-stone-200 outline-none focus:border-accent ${
            error ? "border-accent-dark" : "border-stone-800"
          }`}
        />
        {error ? (
          <p
            role="alert"
            className="mt-3 font-mono text-[11px] tracking-wider text-accent-light"
          >
            That passcode isn&apos;t right. Try again.
          </p>
        ) : null}
        <button
          type="submit"
          className="mt-5 w-full border border-accent/40 bg-accent-10 px-5 py-3 font-mono text-xs tracking-[0.2em] text-accent transition-colors hover:border-accent hover:bg-accent-20"
        >
          OPEN
        </button>
      </form>
    </main>
  );
}

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: "UTC",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function LeadCard({ lead }: { lead: Lead }) {
  return (
    <article className="border border-stone-800 bg-stone-900/20 px-5 py-6 sm:px-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-serif text-xl font-medium text-stone-100">
          {lead.name}
          {lead.role ? (
            <span className="text-stone-500"> · {lead.role}</span>
          ) : null}
        </h2>
        <p className="font-mono text-[10.5px] tracking-[0.16em] text-stone-600">
          {when(lead.receivedAt)} UTC
        </p>
      </div>

      <p className="mt-1.5 text-[15px] text-stone-300">{lead.company}</p>

      <p className="mt-3">
        <a
          href={`mailto:${lead.email}?subject=${encodeURIComponent(
            "Following up — Wolfpack Security",
          )}`}
          className="font-mono text-[13px] text-accent hover:text-accent-light"
        >
          {lead.email}
        </a>
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {lead.via && lead.via !== "direct" ? (
          <span className="border border-stone-800 px-2.5 py-1 font-mono text-[10.5px] tracking-wider text-stone-400">
            VIA {lead.via.toUpperCase()}
          </span>
        ) : null}
        {lead.notified ? null : (
          <span
            title="The notification email did not go out. This page is the only place it appeared."
            className="border border-accent-dark px-2.5 py-1 font-mono text-[10.5px] tracking-wider text-accent-light"
          >
            NOT EMAILED
          </span>
        )}
        {lead.driver ? (
          <span className="border border-stone-800 px-2.5 py-1 font-mono text-[10.5px] tracking-wider text-accent">
            {lead.driver.toUpperCase()}
          </span>
        ) : null}
        {lead.timeline ? (
          <span className="border border-stone-800 px-2.5 py-1 font-mono text-[10.5px] tracking-wider text-stone-400">
            {lead.timeline.toUpperCase()}
          </span>
        ) : null}
      </div>

      {lead.notes ? (
        <p className="mt-4 border-l-2 border-stone-800 pl-4 text-[14.5px] leading-relaxed whitespace-pre-wrap text-stone-400">
          {lead.notes}
        </p>
      ) : null}
    </article>
  );
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  if (!(await isUnlocked())) {
    const { e } = await searchParams;
    return <Gate error={e === "1"} unset={!process.env.LEADS_PASSCODE} />;
  }

  const leads = await readLeads();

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

      <h1 className="mt-14 font-serif text-4xl font-light leading-tight text-stone-100">
        Leads
      </h1>
      <p className="mt-3 font-mono text-[10.5px] tracking-[0.2em] text-stone-600">
        {leads.length === 0
          ? "NOTHING YET"
          : `${leads.length} TOTAL · NEWEST FIRST`}
      </p>

      {leads.length === 0 ? (
        <p className="mt-8 border border-stone-800 bg-stone-900/20 px-5 py-6 text-[14.5px] leading-relaxed text-stone-500">
          Nothing has come in yet. Submissions appear here the moment they
          arrive, whether or not the notification email went out.
        </p>
      ) : (
        <div className="mt-8 space-y-5">
          {leads.map((lead) => (
            <LeadCard key={`${lead.receivedAt}-${lead.email}`} lead={lead} />
          ))}
        </div>
      )}
    </main>
  );
}
