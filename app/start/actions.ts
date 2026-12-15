"use server";

import { headers } from "next/headers";

import { contactEmail } from "./contact";
import { DRIVERS, TIMELINES } from "./fields";
import { notifyOfLead } from "./notify";
import { updateLead, writeLead, type Lead } from "./store";

export interface InterestState {
  ok: boolean;
  /** Shown above the form when something went wrong overall. */
  message?: string;
  /** Keyed by field name. */
  errors?: Record<string, string>;
  /** Echoed back so a rejected submission does not empty the form. */
  values?: Record<string, string>;
}

/* Generous for a human, closed for anyone pasting a payload into a public
   endpoint. */
const LIMITS: Record<string, number> = {
  name: 120,
  email: 200,
  company: 160,
  role: 120,
  notes: 4000,
};

const field = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "")
    .replace(/\u0000/g, "")
    .trim();

/* Deliberately permissive. The job is to catch a typo, not to adjudicate
   RFC 5322 — a real address this rejected would cost a lead. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function submitInterest(
  _prevState: InterestState,
  formData: FormData,
): Promise<InterestState> {
  const values = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    company: field(formData, "company"),
    role: field(formData, "role"),
    driver: field(formData, "driver"),
    timeline: field(formData, "timeline"),
    notes: field(formData, "notes"),
  };

  /* Honeypot. A real browser never fills a field it cannot see; most naive
     bots fill everything. Answer as though it succeeded — telling a spammer
     which check caught them only helps them past it next time. */
  if (field(formData, "website") !== "") {
    return { ok: true };
  }

  const errors: Record<string, string> = {};

  if (!values.name) errors.name = "Please tell us your name.";
  if (!values.email) {
    errors.email = "We need an email address to reply to.";
  } else if (!EMAIL.test(values.email)) {
    errors.email = "That doesn't look like an email address.";
  }
  if (!values.company) errors.company = "Which organization is this for?";

  for (const [key, max] of Object.entries(LIMITS)) {
    const value = values[key as keyof typeof values];
    if (value && value.length > max) {
      errors[key] = `Please keep this under ${max} characters.`;
    }
  }

  /* The selects are closed lists, so anything else was not chosen by a person
     using the form. Drop the value rather than reject the lead. */
  const driver = (DRIVERS as readonly string[]).includes(values.driver)
    ? values.driver
    : "";
  const timeline = (TIMELINES as readonly string[]).includes(values.timeline)
    ? values.timeline
    : "";

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, values };
  }

  const headerList = await headers();
  const lead: Lead = {
    via: field(formData, "via") || "direct",
    name: values.name,
    email: values.email,
    company: values.company,
    role: values.role,
    driver,
    timeline,
    notes: values.notes,
    receivedAt: new Date().toISOString(),
    ipAddress: (headerList.get("x-forwarded-for") ?? "").split(",")[0].trim(),
    userAgent: headerList.get("user-agent") ?? "",
    notified: false,
  };

  /* Store first, then notify. The other order would lose the lead entirely
     during a mail provider outage. */
  let pathname: string;
  try {
    pathname = await writeLead(lead);
  } catch {
    const fallback = contactEmail();
    return {
      ok: false,
      message:
        "Something went wrong on our end and your message wasn't saved. " +
        (fallback
          ? `Please email ${fallback} directly — we don't want to lose it.`
          : "Please call us directly — we don't want to lose it."),
      values,
    };
  }

  /* Best effort. The visitor is told it arrived because it did: it is in the
     store either way, and whether our own notification landed is our problem
     to chase, not theirs to worry about. */
  if (await notifyOfLead(lead)) {
    try {
      await updateLead(pathname, { ...lead, notified: true });
    } catch {
      /* The lead is recorded; only the flag failed to update. */
    }
  }

  return { ok: true };
}
