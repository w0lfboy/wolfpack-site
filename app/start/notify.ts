import "server-only";

import { notifyAddress } from "./contact";
import type { Lead } from "./store";

/* Emails a lead on arrival.
 *
 * Uses Resend's REST API directly rather than their SDK — it is one POST, and
 * a dependency whose whole job is to wrap one POST is a dependency to keep
 * updated forever.
 *
 * Configuration:
 *   RESEND_API_KEY   without it nothing is sent and the lead is stored only
 *   LEAD_FROM        the From address. Must sit on a domain verified with the
 *                    provider, which is why it is separate from the address
 *                    the mail is going TO
 *   LEAD_NOTIFY_TO   recipient; falls back to CONTACT_EMAIL
 *
 * Never throws. The lead is already stored by the time this runs, and a
 * failed notification must not turn a captured lead into an error page. */

function body(lead: Lead): string {
  const line = (label: string, value: string) =>
    value ? `${label}: ${value}\n` : "";

  return (
    `${lead.name} got in touch through the site.\n\n` +
    line("Name", lead.name) +
    line("Email", lead.email) +
    line("Company", lead.company) +
    line("Role", lead.role) +
    line("Prompting it", lead.driver) +
    line("Timing", lead.timeline) +
    line("Came via", lead.via) +
    `Received: ${lead.receivedAt}\n` +
    (lead.notes ? `\nWhat they wrote:\n${lead.notes}\n` : "") +
    `\nReplying to this message answers them directly.\n`
  );
}

export async function notifyOfLead(lead: Lead): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.LEAD_FROM?.trim();
  const to = notifyAddress();

  /* Say which piece is missing. A notification that silently never fires is
     far more expensive than a line in the log — the lead is sitting in the
     store with nobody told about it. Names only, never values. */
  if (!key || !from || !to) {
    const missing = [
      !key && "RESEND_API_KEY",
      !from && "LEAD_FROM",
      !to && "LEAD_NOTIFY_TO/CONTACT_EMAIL",
    ].filter(Boolean);
    console.error(`[lead-notify] not sent — unset: ${missing.join(", ")}`);
    return false;
  }

  try {
    /* Bounded. A provider that hangs must not hold the visitor's submission
       open — the lead is stored already, so giving up here costs a
       notification, not the lead. */
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: lead.email,
        subject: `New enquiry — ${lead.company}${
          lead.driver ? ` · ${lead.driver}` : ""
        }`,
        text: body(lead),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      /* Resend explains the refusal in the body — an unverified sending
         domain being much the most common. Worth having verbatim: without
         it the only symptom is a lead that quietly never arrived. */
      const detail = await response.text().catch(() => "");
      console.error(
        `[lead-notify] provider refused (HTTP ${response.status}): ${detail.slice(0, 500)}`,
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error(
      `[lead-notify] send failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
}
