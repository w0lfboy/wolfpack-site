/* The closed lists behind the two dropdowns, shared by the form and the leads
 * page so a stored value can never render as something the form never offered.
 *
 * Deliberately data only — no contact details and nothing that reads the
 * environment, because this module is imported by a Client Component. */

export const DRIVERS = [
  "SOC 2 audit period",
  "Lloyd's or coverholder audit",
  "NYDFS Part 500 attestation",
  "Client or carrier security questionnaire",
  "Cyber insurance requirement",
  "CMMC / NIST 800-171",
  "No deadline — looking ahead",
  "Something else",
] as const;

export const TIMELINES = [
  "Inside 30 days",
  "1–3 months",
  "3–6 months",
  "Not sure yet",
] as const;
