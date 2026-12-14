"use client";
import { useRouter } from "next/navigation";
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ActionState } from "@/lib/action-state";
import { tr, type Lang } from "@/lib/i18n";
import { ERROR_TEXT } from "@/lib/study";

const FormContext = createContext<{ errors: Record<string, string>; lang: Lang }>({ errors: {}, lang: "en" });

type ActionFormProps = {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  lang?: Lang;
  /** Omit when the children include their own submit buttons. */
  submit?: string;
  submitClass?: string;
  /** Ask before sending, for actions that are hard to undo. */
  confirm?: string;
  /** Show the revealed value in a pop-up, then go to `href`. */
  dialog?: { title: string; body: string; done: string; href: string };
  children?: ReactNode;
};

export function ActionForm({ action, lang = "en", submit, submitClass = "btn", confirm, dialog, children }: ActionFormProps) {
  const [state, run, pending] = useActionState(action, null);
  const [local, setLocal] = useState<Record<string, string> | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const t = tr(lang);
  const errors = local ?? state?.errors ?? {};
  const message = local ? t("Some answers need attention. They are marked on the form.", "Akwai amsoshin da ke buƙatar gyara. An nuna su a cikin fom ɗin.") : pending ? "" : state?.message;

  useEffect(() => {
    if (dialog && state?.reveal) modal.current?.showModal();
  }, [dialog, state]);
  useEffect(() => {
    if (local || state?.errors) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [local, state]);

  return (
    <form
      ref={form}
      className="stack"
      action={run}
      noValidate
      onSubmit={(e) => {
        // Sent by hand so React does not clear the answers when something needs fixing.
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const found: Record<string, string> = {};
        for (const el of e.currentTarget.elements) {
          if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) || el.validity.valid) continue;
          found[el.name] ??= el.validity.customError ? el.validationMessage : el.type === "checkbox" ? "consent" : el.validity.valueMissing ? "required" : el.type === "email" ? "email" : "check";
        }
        if (Object.keys(found).length) return setLocal(found);
        const question = submitter?.dataset.confirm ?? confirm;
        if (question && !window.confirm(question)) return;
        setLocal(null);
        const data = new FormData(e.currentTarget, submitter);
        startTransition(() => run(data));
      }}
    >
      <input type="hidden" name="lang" value={lang} />
      <FormContext value={{ errors, lang }}>{children}</FormContext>
      <p className={state?.ok && !local ? "msg ok" : "msg"} role="status">{message}</p>
      {state?.reveal && !dialog && (
        <div className="reveal">
          <p>{state.reveal.label}</p>
          <span className="code">{state.reveal.value}</span>
        </div>
      )}
      {submit && (
        <div>
          <button className={submitClass} disabled={pending}>{pending ? t("Sending…", "Ana aikawa…") : submit}</button>
        </div>
      )}
      {dialog && (
        <dialog ref={modal} aria-labelledby="done-title" onClose={() => router.push(dialog.href)}>
          <h2 id="done-title">{dialog.title}</h2>
          <p>{dialog.body}</p>
          <span className="code">{state?.reveal?.value}</span>
          <button type="button" className="btn" onClick={() => modal.current?.close()}>{dialog.done}</button>
        </dialog>
      )}
    </form>
  );
}

export function useField(name: string) {
  const { errors, lang } = useContext(FormContext);
  const id = useId();
  const code = errors[name];
  const text = code ? (ERROR_TEXT[code]?.[lang === "ha" ? 1 : 0] ?? code) : undefined;
  return { id, lang, error: text && <p className="err" id={`${id}-e`}>{text}</p>, aria: { "aria-invalid": text ? true : undefined, "aria-describedby": text ? `${id}-e` : undefined } };
}

type Common = { name: string; label: string; hint?: string; required?: boolean };

function Label({ htmlFor, label, hint, required, lang }: { htmlFor: string; label: string; hint?: string; required?: boolean; lang: Lang }) {
  return (
    <>
      <label htmlFor={htmlFor}>
        {label}
        {!required && <span className="hint"> ({tr(lang)("optional", "ba dole ba")})</span>}
      </label>
      {hint && <p className="hint">{hint}</p>}
    </>
  );
}

export function TextField({ name, label, hint, required, ...input }: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const f = useField(name);
  return (
    <div className="field">
      <Label htmlFor={f.id} {...{ label, hint, required }} lang={f.lang} />
      <input id={f.id} name={name} required={required} {...f.aria} {...input} />
      {f.error}
    </div>
  );
}

export function FileField({ maxMb, ...props }: Common & { maxMb: number; accept: string; multiple?: boolean }) {
  return (
    <TextField
      {...props}
      type="file"
      onChange={(e) => {
        // The server refuses bigger uploads outright, so say so before sending.
        const size = [...(e.target.files ?? [])].reduce((n, f) => n + f.size, 0);
        e.target.setCustomValidity(size > maxMb * 1e6 ? `These files are ${Math.ceil(size / 1e6)} MB. The limit is ${maxMb} MB, so choose fewer.` : "");
      }}
    />
  );
}

export function TextArea({ name, label, hint, required, ...input }: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const f = useField(name);
  return (
    <div className="field">
      <Label htmlFor={f.id} {...{ label, hint, required }} lang={f.lang} />
      <textarea id={f.id} name={name} required={required} {...f.aria} {...input} />
      {f.error}
    </div>
  );
}

export type Option = readonly [value: string, label: string];

export function SelectField({ name, label, hint, required, options, ...input }: Common & { options: readonly Option[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const f = useField(name);
  return (
    <div className="field">
      <Label htmlFor={f.id} {...{ label, hint, required }} lang={f.lang} />
      <select id={f.id} name={name} required={required} {...f.aria} {...input} defaultValue={input.value === undefined ? (input.defaultValue ?? "") : undefined}>
        <option value="">{tr(f.lang)("Choose…", "Zaɓi…")}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {f.error}
    </div>
  );
}

export function CheckField({ name, label, required, defaultChecked }: Common & { defaultChecked?: boolean }) {
  const f = useField(name);
  return (
    <div className="field">
      <label className="check">
        <input type="checkbox" name={name} required={required} defaultChecked={defaultChecked} {...f.aria} />
        <span>{label}</span>
      </label>
      {f.error}
    </div>
  );
}

export function Choices({ name, label, options, type = "radio", required, chosen = [] }: Common & { options: readonly Option[]; type?: "radio" | "checkbox"; chosen?: readonly string[] }) {
  const f = useField(name);
  return (
    <div className="field" role="group" aria-labelledby={`${f.id}-l`}>
      <span className="label" id={`${f.id}-l`}>{label}</span>
      <div className="choices">
        {options.map(([v, l]) => (
          <label key={v}>
            <input type={type} name={name} value={v} required={required && type === "radio"} defaultChecked={chosen.includes(v)} {...f.aria} />
            {l}
          </label>
        ))}
      </div>
      {f.error}
    </div>
  );
}

/** Hidden from people. Bots fill it, and the server then refuses the form. */
export const Trap = () => (
  <div className="trap" aria-hidden="true">
    <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
  </div>
);
