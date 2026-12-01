"use client";

import { useActionState, useId, useRef, useState } from "react";

import { submitAccessForm, type AccessState } from "../actions";
import {
  ACCESS_SECTIONS,
  fieldKey,
  type AccessDraft,
  type ColumnSpec,
  type FieldSpec,
  type SectionSpec,
} from "../access-form";

/* The Environment & Access Request as a form.
 *
 * Rows carry a key that is stable across a removal, so React does not reuse
 * the wrong DOM node; the input *names* use the array position instead, and
 * the server sorts and compacts them, so renumbering cannot drop data.
 *
 * Keys start at the row's initial index and count up from there, rather than
 * coming from a module-level counter: a counter advances once during SSR and
 * again during hydration, which makes the two renders disagree. Element ids
 * hang off useId() for the same reason. */

const inputClass =
  "w-full border border-stone-800 bg-stone-950/60 px-3 py-2.5 text-sm text-stone-200 outline-none placeholder:text-stone-700 focus:border-accent";
const labelClass =
  "block font-mono text-[10px] tracking-[0.18em] text-stone-500";

type Row = { key: number; values: Record<string, string> };

function YesNo({ name, value }: { name: string; value: string }) {
  const [current, setCurrent] = useState(value);
  return (
    <div className="flex gap-2">
      <input type="hidden" name={name} value={current} />
      {["Yes", "No"].map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={current === option}
          onClick={() => setCurrent(current === option ? "" : option)}
          className={`border px-4 py-2 font-mono text-[11px] tracking-[0.16em] transition-colors ${
            current === option
              ? "border-accent bg-accent-10 text-accent"
              : "border-stone-800 text-stone-500 hover:border-stone-700"
          }`}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function Field({
  section,
  field,
  value,
}: {
  section: SectionSpec;
  field: FieldSpec;
  value: string;
}) {
  const name = `f.${section.id}.${field.name}`;
  const id = `${section.id}-${field.name}`;

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {field.label.toUpperCase()}
      </label>
      {field.help ? (
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-stone-600">
          {field.help}
        </p>
      ) : null}
      <div className="mt-2">
        {field.kind === "yesno" ? (
          <YesNo name={name} value={value} />
        ) : field.kind === "choice" ? (
          <select
            id={id}
            name={name}
            defaultValue={value}
            className={`${inputClass} appearance-none`}
          >
            <option value="">Not answered</option>
            {(field.options ?? []).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : field.kind === "textarea" ? (
          <textarea
            id={id}
            name={name}
            rows={3}
            defaultValue={value}
            placeholder={field.placeholder}
            className={`${inputClass} resize-y`}
          />
        ) : (
          <input
            id={id}
            name={name}
            type="text"
            defaultValue={value}
            placeholder={field.placeholder}
            className={inputClass}
          />
        )}
      </div>
    </div>
  );
}

function RowEditor({
  section,
  initial,
}: {
  section: SectionSpec & { kind: "rows" };
  initial: Array<Record<string, string>>;
}) {
  const baseId = useId();
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length > 0 ? initial : section.seed).map((values, index) => ({
      key: index,
      values: { ...values },
    })),
  );
  const nextKey = useRef(rows.length);

  const blank = () =>
    Object.fromEntries(section.columns.map((c) => [c.name, ""]));

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div
          key={row.key}
          className="border border-stone-800/70 bg-stone-950/40 px-3.5 py-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="font-mono text-[10px] tracking-[0.18em] text-stone-600">
              {String(index + 1).padStart(2, "0")}
            </span>
            {rows.length > 1 ? (
              <button
                type="button"
                onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                className="font-mono text-[10px] tracking-[0.18em] text-stone-600 underline-offset-4 hover:text-accent hover:underline"
              >
                REMOVE
              </button>
            ) : null}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {section.columns.map((col: ColumnSpec) => {
              const name = `r.${section.id}.${index}.${col.name}`;
              const id = `${baseId}-${index}-${col.name}`;
              return (
                <div key={col.name}>
                  <label htmlFor={id} className={labelClass}>
                    {col.label.toUpperCase()}
                  </label>
                  <div className="mt-2">
                    {col.kind === "yesno" ? (
                      <YesNo name={name} value={row.values[col.name] ?? ""} />
                    ) : (
                      <input
                        id={id}
                        name={name}
                        type="text"
                        defaultValue={row.values[col.name] ?? ""}
                        placeholder={col.placeholder}
                        className={`${inputClass} ${col.mono ? "font-mono text-[13px]" : ""}`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          setRows([...rows, { key: (nextKey.current += 1), values: blank() }])
        }
        className="border border-stone-800 px-4 py-2.5 font-mono text-[11px] tracking-[0.18em] text-stone-400 transition-colors hover:border-accent hover:text-accent"
      >
        + {section.addLabel.toUpperCase()}
      </button>
    </div>
  );
}

export function AccessForm({
  draft,
  defaultName,
  defaultEmail,
  returnedAt,
}: {
  draft: Pick<AccessDraft, "fields" | "rows"> & { savedAt?: string };
  defaultName: string;
  defaultEmail: string;
  returnedAt: string | null;
}) {
  const [state, formAction, isPending] = useActionState<AccessState, FormData>(
    submitAccessForm,
    {},
  );

  return (
    <form action={formAction} className="mt-10">
      {state.saved ? (
        <p
          role="status"
          className="mb-8 border border-stone-700 bg-stone-900/50 px-4 py-3 text-[13.5px] text-stone-300"
        >
          Draft saved. You can close this page and come back to it with the same
          passcode.
        </p>
      ) : null}

      <div className="space-y-5">
        {ACCESS_SECTIONS.map((section) => (
          <section
            key={section.id}
            className="border border-stone-800 bg-stone-900/20 px-5 py-6 sm:px-7"
          >
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <span className="font-mono text-[11px] tracking-[0.2em] text-accent">
                {section.number}
              </span>
              <h2 className="font-serif text-xl font-light text-stone-100">
                {section.title}
              </h2>
              {section.blocking ? (
                <span className="border border-accent-dark px-2 py-1 font-mono text-[9.5px] tracking-[0.16em] text-accent-light">
                  {section.blocking.toUpperCase()}
                </span>
              ) : null}
            </div>

            {section.intro ? (
              <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-stone-400">
                {section.intro}
              </p>
            ) : null}

            <div className="mt-5 space-y-5">
              {section.kind === "rows" ? (
                <>
                  <RowEditor
                    section={section}
                    initial={draft.rows[section.id] ?? []}
                  />
                  {(section.fields ?? []).map((field) => (
                    <Field
                      key={field.name}
                      section={section}
                      field={field}
                      value={draft.fields[fieldKey(section.id, field.name)] ?? ""}
                    />
                  ))}
                </>
              ) : (
                section.fields.map((field) => (
                  <Field
                    key={field.name}
                    section={section}
                    field={field}
                    value={draft.fields[fieldKey(section.id, field.name)] ?? ""}
                  />
                ))
              )}
            </div>

            {section.note ? (
              <p className="mt-5 border-l-2 border-accent pl-4 text-[12.5px] leading-relaxed text-stone-500">
                {section.note}
              </p>
            ) : null}
          </section>
        ))}
      </div>

      <section className="mt-5 border border-stone-800 bg-stone-900/20 px-5 py-6 sm:px-7">
        <h2 className="font-serif text-xl font-light text-stone-100">
          Returning the form
        </h2>
        <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-stone-400">
          You can return it with gaps — anything unanswered is listed at the end
          of the document we generate, so we know what is still to come. Save a
          draft any time and pick it up later with the same passcode.
        </p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="submittedBy" className={labelClass}>
              YOUR NAME
            </label>
            <input
              id="submittedBy"
              name="submittedBy"
              type="text"
              required
              defaultValue={defaultName}
              className={`mt-2 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="submittedByTitle" className={labelClass}>
              TITLE
            </label>
            <input
              id="submittedByTitle"
              name="submittedByTitle"
              type="text"
              className={`mt-2 ${inputClass}`}
            />
          </div>
        </div>
        <div className="mt-5">
          <label htmlFor="submittedByEmail" className={labelClass}>
            EMAIL
          </label>
          <input
            id="submittedByEmail"
            name="submittedByEmail"
            type="email"
            required
            defaultValue={defaultEmail}
            className={`mt-2 ${inputClass} font-mono text-[13px]`}
          />
        </div>

        {state.error ? (
          <p
            role="alert"
            className="mt-5 border-l-2 border-accent-dark bg-accent-10 px-4 py-3 text-[13px] leading-relaxed text-accent-light"
          >
            {state.error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            name="intent"
            value="return"
            disabled={isPending}
            className="border border-accent/40 bg-accent-10 px-5 py-3 font-mono text-xs tracking-[0.2em] text-accent transition-colors hover:border-accent hover:bg-accent-20 disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-transparent disabled:text-stone-700 sm:flex-1"
          >
            {isPending ? "WORKING…" : returnedAt ? "RETURN UPDATED FORM" : "RETURN THE FORM"}
          </button>
          <button
            type="submit"
            name="intent"
            value="save"
            formNoValidate
            disabled={isPending}
            className="border border-stone-700 px-5 py-3 font-mono text-xs tracking-[0.2em] text-stone-300 transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:text-stone-700"
          >
            SAVE DRAFT
          </button>
        </div>
      </section>
    </form>
  );
}
