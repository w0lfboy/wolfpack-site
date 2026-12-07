/* The Environment & Access Request, as data.
 *
 * One schema drives the web form, the validation and the generated document,
 * so a question cannot exist in the form but be missing from the PDF, or vice
 * versa. The Word version of this document is built by a separate pipeline
 * outside this repo; when a question changes, both need the change — which is
 * why the wording here is kept close to the Word original rather than
 * paraphrased. */

export type FieldKind = "text" | "textarea" | "yesno" | "choice";

export interface FieldSpec {
  name: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  options?: string[];
  help?: string;
}

export interface ColumnSpec {
  name: string;
  label: string;
  kind: "text" | "yesno";
  /** Fraction of the content width, used when rendering the PDF. */
  width: number;
  mono?: boolean;
  center?: boolean;
  placeholder?: string;
}

interface SectionBase {
  id: string;
  number: string;
  title: string;
  blocking?: string;
  intro?: string;
  note?: string;
}

export type SectionSpec = SectionBase &
  (
    | { kind: "fields"; fields: FieldSpec[] }
    | {
        kind: "rows";
        columns: ColumnSpec[];
        seed: Array<Record<string, string>>;
        addLabel: string;
        /** Extra questions rendered after the table. */
        fields?: FieldSpec[];
      }
  );

export const ACCESS_SECTIONS: readonly SectionSpec[] = [
  {
    id: "accounts",
    number: "1",
    title: "AWS Accounts",
    blocking: "Blocking",
    intro:
      "Every account in the GSR organization. The scope statement in the final report names each one, so this list needs to be exact. Add a row for each account beyond those already known to us.",
    kind: "rows",
    addLabel: "Add account",
    columns: [
      { name: "accountId", label: "Account ID", kind: "text", width: 0.2, mono: true, placeholder: "123456789012" },
      { name: "name", label: "Account name", kind: "text", width: 0.26, placeholder: "GSR PROD" },
      { name: "production", label: "Production?", kind: "yesno", width: 0.16, center: true },
      { name: "purpose", label: "Purpose / workload", kind: "text", width: 0.38 },
    ],
    seed: [
      { accountId: "730335374151", name: "GSR PROD", production: "Yes", purpose: "" },
      { accountId: "058264312525", name: "Org Management", production: "No", purpose: "" },
      { accountId: "853869587124", name: "MGA Master", production: "No", purpose: "" },
      { accountId: "346975092271", name: "MGAW PRD", production: "", purpose: "" },
      { accountId: "417414404406", name: "MGAW QA", production: "No", purpose: "" },
    ],
  },
  {
    id: "awsaccess",
    number: "2",
    title: "AWS Access",
    blocking: "Blocking",
    intro:
      "Wolfpack requires read-only access. We do not want, and will not accept, the ability to make changes. Policies requested: SecurityAudit and ReadOnlyAccess.",
    note: "If you would rather avoid standing access, a time-boxed role with a session policy is fine — tell us which you prefer and we will supply the trust policy.",
    kind: "fields",
    fields: [
      {
        name: "method",
        label: "Preferred access method",
        kind: "choice",
        options: ["Cross-account IAM role", "IAM user per account"],
      },
      {
        name: "duration",
        label: "Standing or time-boxed",
        kind: "choice",
        options: ["Standing read-only for the testing window", "Time-boxed role with session policy"],
      },
      {
        name: "mfa",
        label: "MFA enrolment detail",
        kind: "text",
        placeholder: "How we enrol, and who to contact for it",
      },
      {
        name: "provisioner",
        label: "Who will provision the access",
        kind: "text",
      },
    ],
  },
  {
    id: "applications",
    number: "3",
    title: "Applications in Scope",
    blocking: "Blocking",
    intro:
      "Every production web application to be tested. Anything not listed here will not be tested.",
    kind: "rows",
    addLabel: "Add application",
    columns: [
      { name: "application", label: "Application", kind: "text", width: 0.3 },
      { name: "url", label: "Production URL", kind: "text", width: 0.42, mono: true, placeholder: "https://" },
      { name: "notes", label: "Notes / known constraints", kind: "text", width: 0.28 },
    ],
    seed: [{ application: "", url: "", notes: "" }],
    fields: [
      {
        name: "propertyguardian",
        label: "direct.propertyguardian.com still live and in scope?",
        kind: "yesno",
        help: "Featured in prior testing.",
      },
      {
        name: "receiver",
        label: "receiver.greenshieldrisk.com still live and in scope?",
        kind: "yesno",
        help: "Featured in prior testing.",
      },
    ],
  },
  {
    id: "credentials",
    number: "4",
    title: "Application Test Credentials",
    blocking: "Blocking for Phase 2",
    intro:
      "Two accounts per application, created for this engagement and disabled afterwards. Please do not give us a real user's credentials, and send passwords by a separate channel from this form.",
    note:
      "Two roles are required because a significant class of findings — broken access control between privilege levels — cannot be tested with a single account.",
    kind: "fields",
    fields: [
      { name: "standardUser", label: "Standard user username", kind: "text" },
      { name: "adminUser", label: "Administrator username", kind: "text" },
      {
        name: "mfaHandling",
        label: "If MFA is enforced, how should we enrol these two accounts?",
        kind: "textarea",
      },
    ],
  },
  {
    id: "identity",
    number: "5",
    title: "Identity Tenants",
    kind: "fields",
    fields: [
      {
        name: "entraTenant",
        label: "Microsoft Entra ID tenant name or ID",
        kind: "text",
        help: "Plus a read-only directory role (Global Reader or equivalent) and read access to Conditional Access policies.",
      },
      { name: "entraTestAccount", label: "Entra ID test account", kind: "text" },
      {
        name: "identityCenter",
        label: "AWS IAM Identity Center federation model in use",
        kind: "text",
      },
      { name: "cognito", label: "Amazon Cognito user pool IDs in scope", kind: "text" },
    ],
  },
  {
    id: "azure",
    number: "6",
    title: "Azure Database",
    intro:
      "GSR identified one Azure-hosted database on our call of 30 November 2026.",
    note:
      "Scope here is limited to configuration and exposure review. We will not extract data beyond the proof-of-concept sampling limit in the Rules of Engagement.",
    kind: "fields",
    fields: [
      { name: "inScope", label: "In scope for testing?", kind: "yesno" },
      { name: "resource", label: "Subscription ID and resource name", kind: "text" },
      {
        name: "serviceType",
        label: "Service type",
        kind: "choice",
        options: ["Azure SQL", "PostgreSQL", "Cosmos DB", "Other"],
      },
      { name: "publicReachable", label: "Reachable from the public internet?", kind: "yesno" },
      { name: "productionData", label: "Holds production or customer data?", kind: "yesno" },
      {
        name: "readOnlyPath",
        label: "Read-only access path for configuration review",
        kind: "textarea",
      },
    ],
  },
  {
    id: "exclusions",
    number: "7",
    title: "Exclusions and Constraints",
    intro:
      "Tell us what to stay away from. This is the section that keeps testing out of trouble, so please be specific.",
    kind: "fields",
    fields: [
      { name: "doNotTouch", label: "Systems that must not be touched", kind: "textarea" },
      { name: "midDeployment", label: "Builds or environments mid-deployment", kind: "textarea" },
      { name: "fragile", label: "Fragile or legacy components", kind: "textarea" },
      {
        name: "blackout",
        label: "Blackout periods (releases, quarter close, maintenance)",
        kind: "textarea",
      },
      { name: "thirdParty", label: "Third-party platforms and their agents", kind: "textarea" },
      { name: "remediation", label: "Anything under active remediation", kind: "textarea" },
    ],
  },
  {
    id: "contacts",
    number: "8",
    title: "Contacts",
    kind: "rows",
    addLabel: "Add contact",
    columns: [
      { name: "role", label: "Role", kind: "text", width: 0.28 },
      { name: "name", label: "Name / title", kind: "text", width: 0.28 },
      { name: "contact", label: "Email / mobile", kind: "text", width: 0.44, mono: true },
    ],
    seed: [
      { role: "Primary contact", name: "Jesse Shamrock", contact: "jesse.shamrock@greenshieldrisk.com" },
      { role: "24/7 emergency contact during testing", name: "", contact: "" },
      { role: "Technical / infrastructure contact", name: "", contact: "" },
      { role: "Who receives the final report", name: "", contact: "" },
    ],
  },
  {
    id: "timing",
    number: "9",
    title: "Audit Timing Confirmation",
    blocking: "Blocking for scheduling",
    intro:
      "The testing window is fixed by email between Jesse Shamrock and Taylor Fletcher rather than on signature. Active testing must close by 29 January 2027, with the report no later than 12 February 2027 and the retest letter on 13 March 2027.",
    kind: "fields",
    fields: [
      {
        name: "testingWindow",
        label: "Two-week testing window GSR can support",
        kind: "text",
        help: "On or before 29 January 2027.",
      },
      { name: "auditEnd", label: "Confirmed end date of the audit period", kind: "text" },
      { name: "mustBe2026", label: "Must the test fall within calendar year 2026?", kind: "yesno" },
      { name: "accept2027", label: "Will a 2027 test date satisfy the auditor?", kind: "yesno" },
      { name: "reportDeadline", label: "Date the auditor needs the report in hand", kind: "text" },
    ],
  },
  {
    id: "allowlisting",
    number: "10",
    title: "Allowlisting",
    intro:
      "Wolfpack provides static source IP addresses on execution of the Rules of Engagement. GSR adds them to WAF rules, IP-based IAM conditions and any other relevant control for the engagement, and removes them on completion.",
    kind: "fields",
    fields: [
      { name: "owner", label: "Who will make that change", kind: "text" },
      { name: "leadTime", label: "How long it typically takes", kind: "text" },
    ],
  },
  {
    /* Added at v1.1. GSR's Compass application and its Azure database run in
       BluePond's environment, and both the SOW and the RoE now require the
       hosting party's written authorization before either is tested.

       Two questions, not four: every field here counts toward the outstanding
       list, so a section that cannot be completed by answering "no" would sit
       in the blocking count for the whole engagement. */
    id: "thirdparty",
    number: "11",
    title: "Third-Party Hosted Assets",
    blocking: "Blocking if applicable",
    intro:
      "Where an in-scope application or database runs in a third party's cloud environment, Wolfpack needs that party's written authorization before testing it. Section 3.2 of the Statement of Work and Sections 4.3 and 8 of the Rules of Engagement both require it.",
    note:
      "Wolfpack will leave a third-party hosted asset untested rather than proceed without the hosting party's authorization, even where a path to it is discovered.",
    kind: "fields",
    fields: [
      {
        name: "hosted",
        label: "Any in-scope application or database hosted in a third party's environment?",
        kind: "yesno",
      },
      {
        name: "detail",
        label:
          "If yes — which assets, which party hosts them, and the status of that party's written authorization",
        kind: "textarea",
        help: "Write \u201CNone\u201D if this does not apply.",
      },
    ],
  },
] as const;

export interface AccessSubmission {
  /** Keyed "sectionId.fieldName". */
  fields: Record<string, string>;
  /** Keyed sectionId. */
  rows: Record<string, Array<Record<string, string>>>;
  submittedBy: string;
  submittedByTitle: string;
  submittedByEmail: string;
  submittedAt: string;
  ipAddress: string;
  userAgent: string;
}

export type AccessDraft = Pick<AccessSubmission, "fields" | "rows"> & {
  savedAt: string;
};

export function fieldKey(sectionId: string, name: string): string {
  return `${sectionId}.${name}`;
}

export function emptyDraft(): AccessDraft {
  const rows: AccessDraft["rows"] = {};
  for (const section of ACCESS_SECTIONS) {
    if (section.kind === "rows") {
      rows[section.id] = section.seed.map((r) => ({ ...r }));
    }
  }
  return { fields: {}, rows, savedAt: new Date().toISOString() };
}

/** Every field in the schema, in document order — used by both the form
 *  serialiser and the PDF renderer so neither can miss one. */
export function allFieldSpecs(): Array<{ section: SectionSpec; field: FieldSpec }> {
  const out: Array<{ section: SectionSpec; field: FieldSpec }> = [];
  for (const section of ACCESS_SECTIONS) {
    const fields =
      section.kind === "fields" ? section.fields : (section.fields ?? []);
    for (const field of fields) out.push({ section, field });
  }
  return out;
}

export interface Completeness {
  outstanding: string[];
  blockingOutstanding: string[];
}

/** What is still missing. Deliberately advisory: the client can submit a
 *  partial form, because the alternative is that they stop filling it in and
 *  go back to email. The generated document marks the gaps. */
export function completeness(draft: Pick<AccessDraft, "fields" | "rows">): Completeness {
  const outstanding: string[] = [];
  const blockingOutstanding: string[] = [];

  const flag = (section: SectionSpec, what: string) => {
    const label = `${section.number}. ${section.title} — ${what}`;
    outstanding.push(label);
    if (section.blocking) blockingOutstanding.push(label);
  };

  for (const section of ACCESS_SECTIONS) {
    if (section.kind === "rows") {
      const rows = draft.rows[section.id] ?? [];
      const filled = rows.filter((r) =>
        section.columns.some((c) => (r[c.name] ?? "").trim() !== ""),
      );
      if (filled.length === 0) flag(section, "no rows completed");
      else {
        const incomplete = filled.filter((r) =>
          section.columns.some((c) => (r[c.name] ?? "").trim() === ""),
        ).length;
        if (incomplete > 0) {
          flag(section, `${incomplete} row${incomplete === 1 ? "" : "s"} part-filled`);
        }
      }
    }
    const fields =
      section.kind === "fields" ? section.fields : (section.fields ?? []);
    const missing = fields.filter(
      (f) => (draft.fields[fieldKey(section.id, f.name)] ?? "").trim() === "",
    );
    if (missing.length > 0) {
      flag(section, `${missing.length} of ${fields.length} questions unanswered`);
    }
  }

  return { outstanding, blockingOutstanding };
}
