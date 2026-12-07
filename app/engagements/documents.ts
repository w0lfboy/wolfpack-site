/* The one place that knows which documents belong to this engagement.
 *
 * The path segment carries a random suffix for the same reason the proposal
 * path does: the passcode is the access control, but an unguessable URL keeps
 * the page out of logs, referrers and anyone's address-bar history. */

export const ENGAGEMENT_SLUG = "gsr-fy26-27-ba27497deade";
export const ENGAGEMENT_BASE = `/engagements/${ENGAGEMENT_SLUG}`;
export const ENGAGEMENT_CODE = "GSR-PENTEST-FY26-27";
export const CLIENT_NAME = "Green Shield Risk Solutions";
/** The registered name, used where the wording has legal effect. */
export const CLIENT_LEGAL_NAME = "Green Shield Risk Solutions, LLC";

/** Blob key prefix. Separate from the URL slug so one can rotate without the other. */
export const BLOB_PREFIX = "gsr-fy26-27";

export type DocId = "sow" | "roe" | "access" | "conduct";

export interface EngagementDocument {
  id: DocId;
  kind: string;
  title: string;
  summary: string;
  /** Basename of the PDF, used for the blob key and the download filename. */
  file: string;
  /** Whether this document is executed by signature. */
  signable: boolean;
}

export const DOCUMENTS: readonly EngagementDocument[] = [
  {
    id: "sow",
    kind: "Agreement",
    title: "Statement of Work",
    summary:
      "Scope, deliverables, fee and schedule for the Option A full-scope penetration test.",
    file: "Wolfpack_GSR_SOW_FY26-27",
    signable: true,
  },
  {
    id: "roe",
    kind: "Testing Authorization",
    title: "Rules of Engagement",
    summary:
      "What Wolfpack is authorized to do, what it will not do, and how either party stops the test.",
    file: "Wolfpack_GSR_RulesOfEngagement_FY26-27",
    signable: true,
  },
  {
    id: "access",
    kind: "Pre-engagement Checklist",
    title: "Environment & Access Request",
    summary:
      "What we need from GSR before testing begins. Complete and return it — no signature required.",
    file: "Wolfpack_GSR_Environment_Access_Request_FY26-27",
    signable: false,
  },
  {
    id: "conduct",
    kind: "Reference — GSR document",
    title: "GSR Code of Conduct",
    summary:
      "GSR's own Code of Conduct, v1.2. Section 10 of the Statement of Work commits Wolfpack's testers to it, so the copy we were given is kept here with the rest of the file.",
    file: "GSR_Code_of_Conduct_v1.2",
    signable: false,
  },
] as const;

export function documentById(id: string): EngagementDocument | undefined {
  return DOCUMENTS.find((d) => d.id === id);
}

/** What the signer is agreeing to. Stored verbatim in the signature record so
 *  the wording can never be reconstructed differently after the fact. */
export const CONSENT_TEXT =
  "I agree to transact by electronic means and to be legally bound by my " +
  "electronic signature on this document, which has the same effect as a " +
  "handwritten signature under the federal E-SIGN Act and the Uniform " +
  "Electronic Transactions Act. I confirm I have read the document in full " +
  `and have authority to bind ${CLIENT_LEGAL_NAME} to its terms.`;
