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
  if (!key || !from || !to) return false;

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

    return response.ok;
  } catch {
    return false;
  }
}
