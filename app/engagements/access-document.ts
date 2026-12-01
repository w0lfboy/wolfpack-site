import "server-only";

import {
  ACCESS_SECTIONS,
  completeness,
  fieldKey,
  type AccessSubmission,
  type SectionSpec,
} from "./access-form";
import { CLIENT_NAME, ENGAGEMENT_CODE } from "./documents";
import { FlowDocument } from "./pdf-flow";

/* Renders a completed Environment & Access Request from what the client typed.
 *
 * Blank answers are printed as "Not provided" rather than left empty, and the
 * gaps are listed again at the end. A returned form whose silences are
 * invisible is worse than no form: it reads as complete and the missing
 * account ID surfaces on the morning testing was meant to start. */

const NOT_PROVIDED = "Not provided";

function value(submission: AccessSubmission, section: SectionSpec, name: string): string {
  const raw = (submission.fields[fieldKey(section.id, name)] ?? "").trim();
  return raw === "" ? NOT_PROVIDED : raw;
}

export async function renderAccessRequest(
  submission: AccessSubmission,
): Promise<Uint8Array> {
  const doc = await FlowDocument.create({
    metaTop: "ACCESS REQUEST",
    metaBottom: ENGAGEMENT_CODE,
    footer: `${ENGAGEMENT_CODE}   |   ENVIRONMENT & ACCESS REQUEST   |   COMPLETED RETURN   |   CONFIDENTIAL`,
  });

  doc.title({
    eyebrow: "Completed return",
    title: "Environment & Access Request",
    lede: `Completed by ${CLIENT_NAME} and returned to Wolfpack Security through the engagement portal.`,
    partyline: `Wolfpack Security LLC  ·  ${CLIENT_NAME}`,
  });

  const submittedAt = new Date(submission.submittedAt);
  doc.keyValues([
    ["Engagement Code", ENGAGEMENT_CODE],
    ["Completed by", submission.submittedBy],
    ["Title", submission.submittedByTitle || NOT_PROVIDED],
    ["Email", submission.submittedByEmail],
    ["Returned", `${submittedAt.toISOString().slice(0, 19).replace("T", "  ")} UTC`],
    ["Classification", "CONFIDENTIAL"],
  ]);

  const gaps = completeness(submission);
  if (gaps.outstanding.length > 0) {
    doc.note(
      `This return is partially complete: ${gaps.outstanding.length} item${
        gaps.outstanding.length === 1 ? "" : "s"
      } still outstanding, ${gaps.blockingOutstanding.length} of which block the start of testing. They are listed at the end of this document.`,
    );
  } else {
    doc.note("This return is complete. No outstanding items.");
  }

  for (const section of ACCESS_SECTIONS) {
    doc.section(section.number, section.title);

    if (section.blocking) {
      doc.paragraph(section.intro ?? "", { flag: section.blocking });
    } else if (section.intro) {
      doc.paragraph(section.intro);
    }

    if (section.kind === "rows") {
      const rows = (submission.rows[section.id] ?? []).filter((row) =>
        section.columns.some((c) => (row[c.name] ?? "").trim() !== ""),
      );

      if (rows.length === 0) {
        doc.paragraph(NOT_PROVIDED);
      } else {
        doc.table({
          columns: section.columns.map((c) => ({
            label: c.label,
            width: c.width,
            mono: c.mono,
            center: c.center,
          })),
          rows: rows.map((row) =>
            section.columns.map((c) => (row[c.name] ?? "").trim() || "—"),
          ),
        });
      }

      if (section.fields && section.fields.length > 0) {
        doc.keyValues(
          section.fields.map((f) => [f.label, value(submission, section, f.name)]),
        );
      }
    } else {
      doc.keyValues(
        section.fields.map((f) => [f.label, value(submission, section, f.name)]),
      );
    }

    if (section.note) doc.note(section.note);
  }

  if (gaps.outstanding.length > 0) {
    doc.section("", "Outstanding Items");
    doc.paragraph(
      "The following were not answered on this return. Items marked BLOCKING prevent testing from beginning.",
    );
    doc.table({
      columns: [
        { label: "Item", width: 0.78 },
        { label: "Blocking?", width: 0.22, center: true },
      ],
      rows: gaps.outstanding.map((item) => [
        item,
        gaps.blockingOutstanding.includes(item) ? "BLOCKING" : "No",
      ]),
    });
  }

  return doc.save();
}
