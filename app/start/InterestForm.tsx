"use client";

import { useActionState, useId } from "react";

import { submitInterest, type InterestState } from "./actions";
import { DRIVERS, TIMELINES } from "./fields";

const initialState: InterestState = { ok: false };

const inputClass =
  "mt-2 w-full border border-stone-800 bg-stone-950/60 px-3.5 py-2.5 text-[15px] text-stone-200 outline-none placeholder:text-stone-700 focus:border-accent";
const labelClass =
  "block font-mono text-[10.5px] tracking-[0.18em] text-stone-500";

function Field({
  id,
  name,
  label,
  error,
  defaultValue,
  children,
}: {
  id: string;
  name: string;
  label: string;
  error?: string;
  defaultValue?: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children ?? (
        <input
          id={id}
          name={name}
          defaultValue={defaultValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={inputClass}
        />
      )}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 font-mono text-[11px] tracking-wider text-accent-light"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function InterestForm({
  via,
  email,
  phone,
}: {
  via: string;
  email: string;
  phone: string;
}) {
  const [state, formAction, pending] = useActionState(
    submitInterest,
    initialState,
  );
  const uid = useId();
  const id = (suffix: string) => `${uid}-${suffix}`;

  const errors = state.errors ?? {};
  const values = state.values ?? {};

  if (state.ok) {
    return (
      <div
        role="status"
        className="border-l-2 border-accent bg-accent-10 px-6 py-7"
      >
        <p className="font-mono text-[10.5px] tracking-[0.2em] text-accent">
          RECEIVED
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-stone-300">
          Thanks — that&rsquo;s with us. Taylor reads these himself and will
          reply within one business day, usually sooner.
        </p>
        {email || phone ? (
          <p className="mt-3 text-[14px] leading-relaxed text-stone-500">
            If it&rsquo;s urgent,{" "}
            {phone ? <>call {phone}</> : null}
            {phone && email ? " or " : null}
            {email ? (
              <>
                email{" "}
                <a
                  href={`mailto:${email}`}
                  className="text-accent hover:text-accent-light"
                >
                  {email}
                </a>
              </>
            ) : null}
            .
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="via" value={via} />

      {/* Honeypot. Out of sight, out of the tab order and hidden from screen
          readers, so no person is ever offered it. */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
      >
        <label htmlFor={id("website")}>Website</label>
        <input
          id={id("website")}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {state.message ? (
        <p
          role="alert"
          className="border border-accent-dark bg-accent-10 px-4 py-3.5 text-[14px] leading-relaxed text-accent-light"
        >
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id={id("name")}
          name="name"
          label="NAME"
          error={errors.name}
          defaultValue={values.name}
        />
        <Field
          id={id("email")}
          name="email"
          label="WORK EMAIL"
          error={errors.email}
        >
          <input
            id={id("email")}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            defaultValue={values.email}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? `${id("email")}-error` : undefined}
            className={inputClass}
          />
        </Field>
        <Field
          id={id("company")}
          name="company"
          label="COMPANY"
          error={errors.company}
          defaultValue={values.company}
        />
        <Field
          id={id("role")}
          name="role"
          label="YOUR ROLE (OPTIONAL)"
          error={errors.role}
          defaultValue={values.role}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id("driver")} name="driver" label="WHAT'S PROMPTING THIS">
          <select
            id={id("driver")}
            name="driver"
            defaultValue={values.driver ?? ""}
            className={`${inputClass} appearance-none`}
          >
            <option value="">Select one</option>
            {DRIVERS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
        <Field id={id("timeline")} name="timeline" label="TIMING">
          <select
            id={id("timeline")}
            name="timeline"
            defaultValue={values.timeline ?? ""}
            className={`${inputClass} appearance-none`}
          >
            <option value="">Select one</option>
            {TIMELINES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        id={id("notes")}
        name="notes"
        label="ANYTHING ELSE (OPTIONAL)"
        error={errors.notes}
      >
        <textarea
          id={id("notes")}
          name="notes"
          rows={4}
          defaultValue={values.notes}
          placeholder="The deadline you're working to, what's in scope, who's asking for it — whatever is useful."
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={errors.notes ? `${id("notes")}-error` : undefined}
          className={`${inputClass} resize-y`}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="w-full border border-accent/40 bg-accent-10 px-6 py-3.5 font-mono text-xs tracking-[0.2em] text-accent transition-colors hover:border-accent hover:bg-accent-20 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {pending ? "SENDING…" : "START A CONVERSATION"}
      </button>

      <p className="text-[13px] leading-relaxed text-stone-600">
        Goes straight to Taylor Fletcher. No mailing list, no sequence, no
        sharing it with anyone else.
      </p>
    </form>
  );
}
