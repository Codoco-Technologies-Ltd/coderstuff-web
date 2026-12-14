import { ApiError } from "@codoco-technologies-ltd/shared-ts";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Loaded, useLoad } from "../admin/shared";
import { Problem, SubmitButton } from "../auth/forms";
import { call } from "../auth/session";
import { StateView } from "../components/StateView";
import { FieldInput, MAX_MB, type FormDefinition, type FormField, type Value } from "./fields";

export function FillPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const load = useLoad<FormDefinition>(`/forms/${id}`);
  // A new key is a blank form.
  const [round, setRound] = useState(0);

  return (
    <>
      <Link to="/forms" className="link self-start">
        ← {t("forms.title")}
      </Link>
      <Loaded load={load}>
        {(form) =>
          form.entity || !form.is_active ? (
            <StateView state="notFound" />
          ) : (
            <Filling key={`${form.id} ${round}`} form={form} again={() => setRound(round + 1)} />
          )
        }
      </Loaded>
    </>
  );
}

const empty = (value: Value | undefined) =>
  value === undefined || value === "" || value === false || (Array.isArray(value) && !value.length);

function Filling({ form, again }: { form: FormDefinition; again: () => void }) {
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<string, Value>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // A file already uploaded is not uploaded again when sending is tried a second time.
  const uploaded = useRef(new Map<File, string>());

  function check(field: FormField): string | undefined {
    const value = values[field.key];
    // A half-typed number reads as empty; it must not be left out without a word.
    const input = document.getElementById(`field-${field.key}`);
    if (input instanceof HTMLInputElement && input.validity.badInput) return t("forms.notAccepted");
    if (field.required && empty(value)) return t("forms.required");
    if (field.type === "file" && value) {
      const files = value as File[];
      if (files.length > (field.max_files ?? 1)) {
        return t("forms.tooMany", { count: field.max_files ?? 1 });
      }
      const size = field.max_kb ?? MAX_MB * 1024;
      if (files.some((file) => file.size > size * 1024)) {
        return t("forms.tooBig", { size: Math.round(size / 1024) });
      }
    }
  }

  async function upload(file: File) {
    let id = uploaded.current.get(file);
    if (!id) {
      const body = new FormData();
      body.set("file", file);
      id = (await call<{ id: string }>("post", "/files", { body })).id;
      uploaded.current.set(file, id);
    }
    return id;
  }

  async function answers() {
    const answered: Record<string, unknown> = {};
    for (const field of form.fields) {
      const value = values[field.key];
      if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) continue;
      if (field.type === "number") answered[field.key] = Number(value);
      else if (field.type === "datetime") {
        answered[field.key] = new Date(value as string).toISOString().replace(/\.\d+Z$/, "Z");
      } else if (field.type === "file") {
        const ids = [];
        for (const file of value as File[]) ids.push(await upload(file));
        answered[field.key] = ids;
      } else answered[field.key] = value;
    }
    return answered;
  }

  function fail(found: Record<string, string>) {
    setErrors(found);
    const first = form.fields.find((field) => found[field.key]);
    if (first) document.getElementById(`field-${first.key}`)?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    for (const field of form.fields) {
      const problem = check(field);
      if (problem) found[field.key] = problem;
    }
    setError(null);
    fail(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await call("post", `/forms/${form.id}/submissions`, { body: { answers: await answers() } });
      setSent(true);
    } catch (thrown) {
      const refused = thrown instanceof ApiError && thrown.status === 422 ? thrown.errors : {};
      const keys = Object.keys(refused)
        .filter((name) => name.startsWith("answers."))
        .map((name) => name.split(".")[1]!);
      if (keys.length) fail(Object.fromEntries(keys.map((key) => [key, t("forms.notAccepted")])));
      else setError(thrown);
    }
    setBusy(false);
  }

  if (sent) {
    return (
      <section role="status" className="panel flex max-w-xl flex-col items-start gap-3 p-6">
        <h1 className="text-xl font-bold">{t("forms.sent", { name: form.title })}</h1>
        <span className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={again}>
            {t("forms.fillAgain")}
          </button>
          <Link to="/forms" className="btn">
            {t("forms.title")}
          </Link>
        </span>
      </section>
    );
  }

  return (
    <>
      <h1 className="text-xl font-bold">{form.title}</h1>
      <Problem error={error} />
      <form className="panel flex max-w-xl flex-col gap-4 p-4" onSubmit={submit} noValidate>
        {form.fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={values[field.key]}
            error={errors[field.key]}
            onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
          />
        ))}
        <div className="flex flex-wrap gap-3">
          <SubmitButton busy={busy}>{t("forms.send")}</SubmitButton>
          <Link to="/forms" className="btn">
            {t("roles.cancel")}
          </Link>
        </div>
      </form>
    </>
  );
}
