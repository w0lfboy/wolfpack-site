import type { Metadata } from "next";

import { WolfMark } from "../components/shared";
import { contactEmail, contactPhone } from "./contact";
import { InterestForm } from "./InterestForm";

/* A one-pager to hand to a prospect, with the form attached.
 *
 * Not indexed. This is a page given to someone directly, and it should not
 * compete with the main site for the same terms or turn up in a search.
 *
 * ?via= tags where the link came from. It is never shown to the visitor and
 * never required — the bare URL works and records "direct". */
export const metadata: Metadata = {
  title: "Wolfpack Security LLC",
  description:
    "Penetration testing and compliance readiness, scoped to the organization.",
  robots: { index: false, follow: false, nocache: true },
};

const services = [
  {
    num: "01",
    title: "Penetration testing",
    body: "External and internal network, web application and API, cloud configuration, and identity. Scoped to the environment rather than sold by the day, and taken to proof-of-concept depth — we demonstrate a finding, we do not break production to prove it.",
  },
  {
    num: "02",
    title: "Audit and attestation readiness",
    body: "The testing an auditor, carrier or capacity provider is going to ask you to produce, done early enough to fix what it finds. The report is written to go into an evidence package as it stands, without a translation layer in between.",
  },
  {
    num: "03",
    title: "Vendor and client security questionnaires",
    body: "If a customer, carrier or prime contractor has sent you a security assessment, we help you work out what is actually being asked, prepare the evidence, and answer in a way that earns confidence rather than more questions.",
  },
  {
    num: "04",
    title: "Retest and ongoing work",
    body: "A remediation cycle ending in a signed retest letter, so you can show a finding was closed rather than merely acknowledged. Annual or quarterly cadence where a framework requires it.",
  },
];

const steps: [string, string][] = [
  [
    "Conversation",
    "Free, and genuinely a conversation — what is being asked of you, by whom, and by when.",
  ],
  [
    "Scope and fee",
    "A written scope and a fixed fee before anything starts. No hourly drift.",
  ],
  [
    "Testing",
    "Rules of engagement agreed in writing first, including what is off limits and who we call if something breaks.",
  ],
  [
    "Report and retest",
    "Findings ranked by risk with reproduction detail, a walkthrough with your team, then one retest cycle.",
  ],
];

const frameworks = [
  "SOC 2",
  "NYDFS 23 NYCRR 500",
  "ISO 27001",
  "NIST 800-171",
  "CMMC 2.0",
  "HIPAA",
  "PCI DSS",
];

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ via?: string }>;
}) {
  const { via } = await searchParams;
  const email = contactEmail();
  const phone = contactPhone();

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6 sm:py-20">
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
        PENETRATION TESTING &amp; COMPLIANCE
      </p>
      <h1 className="mt-3.5 font-serif text-4xl font-light leading-[1.15] text-stone-100 sm:text-5xl">
        Someone has asked you to prove your security.
        <span className="block text-stone-400">We help you prove it.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-stone-400">
        Wolfpack Security is a penetration testing and compliance firm in
        Harrisonburg, Virginia. The people who own the firm do the testing. You
        will not be sold to by one person, scoped by a second and tested by a
        third you never met.
      </p>

      {/* ─── What we do ─── */}

      <h2 className="mt-16 font-mono text-[11px] tracking-[0.25em] text-stone-500">
        WHAT WE DO
      </h2>
      <div className="mt-6 grid gap-8">
        {services.map((s) => (
          <article
            key={s.num}
            className="grid gap-3 border-t border-stone-800 pt-6 sm:grid-cols-[3rem_1fr] sm:gap-6"
          >
            <span className="font-mono text-sm text-stone-600">{s.num}</span>
            <div>
              <h3 className="font-serif text-xl font-medium text-stone-200">
                {s.title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-stone-400">
                {s.body}
              </p>
            </div>
          </article>
        ))}
      </div>

      {/* ─── Frameworks ─── */}

      <h2 className="mt-16 font-mono text-[11px] tracking-[0.25em] text-stone-500">
        FRAMEWORKS WE WORK AGAINST
      </h2>
      <ul className="mt-5 flex flex-wrap gap-2">
        {frameworks.map((f) => (
          <li
            key={f}
            className="border border-stone-800 bg-stone-900/30 px-3 py-1.5 font-mono text-[11px] tracking-wider text-accent"
          >
            {f}
          </li>
        ))}
      </ul>

      {/* ─── How it runs ─── */}

      <h2 className="mt-16 font-mono text-[11px] tracking-[0.25em] text-stone-500">
        HOW AN ENGAGEMENT RUNS
      </h2>
      <ol className="mt-6 grid gap-5 sm:grid-cols-2">
        {steps.map(([title, body], i) => (
          <li key={title} className="border border-stone-800 bg-stone-900/30 p-5">
            <p className="font-mono text-[10.5px] tracking-[0.2em] text-stone-600">
              {String(i + 1).padStart(2, "0")}
            </p>
            <p className="mt-2 font-serif text-lg font-medium text-stone-200">
              {title}
            </p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-stone-400">
              {body}
            </p>
          </li>
        ))}
      </ol>

      {/* ─── The form ─── */}

      <div className="mt-16 border border-stone-800 bg-stone-900/40">
        <div className="h-1 bg-gradient-to-r from-accent-dark via-accent to-accent-dark" />
        <div className="px-5 py-8 sm:px-8 sm:py-10">
          <h2 className="font-serif text-2xl font-light text-stone-100">
            Tell us what you&rsquo;re facing.
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-400">
            The first conversation is free and carries no obligation. Even if we
            turn out to be the wrong fit, you will leave it knowing what you are
            actually being asked for.
          </p>
          {email ? (
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-400">
              Prefer email? Write to{" "}
              <a
                href={`mailto:${email}?subject=${encodeURIComponent(
                  "Security testing enquiry",
                )}`}
                className="text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-light"
              >
                {email}
              </a>
              {phone ? <> or call {phone}</> : null}.
            </p>
          ) : null}
          <div className="mt-8">
            <InterestForm via={via ?? "direct"} email={email} phone={phone} />
          </div>
        </div>
      </div>

      <div className="mt-14 border-t border-stone-900 pt-6">
        <p className="font-mono text-[10.5px] leading-relaxed tracking-[0.14em] text-stone-700">
          WOLFPACK SECURITY LLC · HARRISONBURG, VIRGINIA · NATIONWIDE
        </p>
        {email ? (
          <p className="mt-2 text-[13px] leading-relaxed text-stone-600">
            <a href={`mailto:${email}`} className="hover:text-accent">
              {email}
            </a>
            {phone ? <> · {phone}</> : null}
          </p>
        ) : null}
      </div>
    </main>
  );
}
