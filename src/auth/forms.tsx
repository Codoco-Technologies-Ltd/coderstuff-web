import { ApiError } from "@codoco-technologies-ltd/shared-ts";
import type { TFunction } from "i18next";
import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Tools } from "../app/Tools";

/** The refusal in the reader's language: server messages are never shown. */
function problemText(error: unknown, t: TFunction): string {
  if (!(error instanceof ApiError)) return t("error.offline");
  if (error.status === 429) {
    return t("error.too_many_attempts", { count: Math.ceil((error.retryAfter ?? 60) / 60) });
  }
  switch (error.code) {
    case "invalid_credentials":
    case "invalid_code":
    case "invalid_link":
    case "wrong_password":
    case "mfa_already_on":
    case "email_in_use":
    case "cannot_grant":
    case "role_in_use":
    case "system_role":
    case "already_assigned":
    case "forbidden":
    case "not_pending":
    case "in_use":
    case "infected":
    case "scan_unavailable":
    case "not_entitled":
    case "limit_reached":
    case "suspended":
      return t(`error.${error.code}`);
  }
  if (error.status === 422 && (error.errors.name || error.errors.title))
    return t("error.name_taken");
  if (error.status === 422 && error.errors.file) return t("error.file_refused");
  if (error.status === 422 && error.errors.password) return t("error.password_rule");
  return t("error.generic");
}

/** One request at a time, with what went wrong kept until the next try. Typed values are never cleared. */
export function useSubmit(action: (data: FormData, form: HTMLFormElement) => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError(null);
    try {
      await action(new FormData(form), form);
    } catch (thrown) {
      setError(thrown);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, onSubmit };
}

export const value = (data: FormData, name: string) => String(data.get(name) ?? "");

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p role="alert" className="rounded-[10px] border border-danger p-3 font-semibold text-danger">
      {problemText(error, t)}
    </p>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string };

export function Field({ label, hint, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        id={id}
        className="field"
        required
        aria-describedby={hint && `${id}-hint`}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function PasswordField({ label, hint, ...input }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          className="field"
          required
          type={shown ? "text" : "password"}
          aria-describedby={hint && `${id}-hint`}
          {...input}
        />
        <button
          type="button"
          className="btn"
          aria-label={t(shown ? "actions.hidePassword" : "actions.showPassword")}
          onClick={() => setShown(!shown)}
        >
          {t(shown ? "actions.hide" : "actions.show")}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button className="btn btn-primary" disabled={busy} aria-busy={busy}>
      {children}
    </button>
  );
}

/** The frame of every page shown outside the app: which company this is, and one panel. */
export function PublicPage({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col p-4">
      <header className="flex justify-end gap-2">
        <Tools />
      </header>
      <main className="mx-auto flex w-full max-w-sm flex-col gap-4 py-6">
        <p className="text-center">
          <span className="block text-base font-bold">{t("app.name")}</span>
          <span className="text-muted">{window.location.hostname}</span>
        </p>
        <div className="panel flex flex-col gap-4 p-6">
          <h1 className="text-xl font-bold">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
