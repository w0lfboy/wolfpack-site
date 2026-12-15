import "server-only";

/* Contact details come from the environment, never from source.
 *
 * Keeping the address in configuration means it can change without a code
 * change, and it keeps a real mailbox out of the repository and out of the
 * client bundle except where a page deliberately renders it.
 *
 *   CONTACT_EMAIL    shown on the page and used as the reply-to of last resort
 *   CONTACT_PHONE    shown on the page; omitted when unset
 *   LEAD_NOTIFY_TO   where leads are emailed; falls back to CONTACT_EMAIL
 */

export function contactEmail(): string {
  return process.env.CONTACT_EMAIL?.trim() ?? "";
}

export function contactPhone(): string {
  return process.env.CONTACT_PHONE?.trim() ?? "";
}

export function notifyAddress(): string {
  return (process.env.LEAD_NOTIFY_TO?.trim() || contactEmail()).trim();
}
