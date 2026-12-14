import { ApiError } from "@codoco-technologies-ltd/shared-ts";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { Loaded, Select, useLoad, useMay } from "../admin/shared";
import { Field, Problem, SubmitButton } from "../auth/forms";
import { call } from "../auth/session";
import { StateView } from "../components/StateView";
import {
  FIELD_TYPES,
  FieldInput,
  FILE_GROUPS,
  MAX_MB,
  type FormDefinition,
  type FormField,
} from "./fields";

export function BuilderPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const may = useMay();
  const load = useLoad<FormDefinition>(id ? `/forms/${id}` : null);

  return (
    <>
      <Link to="/forms" className="link self-start">
        ← {t("forms.title")}
      </Link>
      {!may(id ? "core.form.update" : "core.form.create") ? (
        <StateView state="forbidden" />
      ) : id ? (
        <Loaded load={load}>{(form) => <Editor key={form.id} form={form} />}</Loaded>
      ) : (
        <Editor key="new" />
      )}
    </>
  );
}

/** A field while it is being built: numbers and choices as typed. */
interface Draft {
  id: number;
  key: string;
  label: string;
  type: FormField["type"];
  required: boolean;
  options: string;
  file_types: string[];
  max_files: string;
  max_mb: string;
}

let next = 0;
const draft = (field?: FormField): Draft => ({
  id: next++,
  key: field?.key ?? "",
  label: field?.label ?? "",
  type: field?.type ?? "text",
  required: field?.required ?? false,
  options: field?.options?.join("\n") ?? "",
  file_types: field?.file_types ?? [],
  max_files: String(field?.max_files ?? 1),
  max_mb: String(field?.max_kb ? Math.round(field.max_kb / 1024) : MAX_MB),
});

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Answers are kept under the key, so one that exists never changes; a new one is made from the label. */
function fields(drafts: Draft[]): FormField[] {
  const taken = new Set(drafts.map((one) => one.key));
  return drafts.map((one, index) => {
    let key = one.key;
    if (!key) {
      const stem =
        one.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^[^a-z]+|_+$/g, "")
          .slice(0, 45) || `field_${index + 1}`;
      key = stem;
      for (let copy = 2; taken.has(key); copy++) key = `${stem}_${copy}`;
      taken.add(key);
    }
    return {
      key,
      label: one.label.trim(),
      type: one.type,
      required: one.required,
      ...(one.type === "select" || one.type === "multi_select"
        ? { options: lines(one.options) }
        : {}),
      ...(one.type === "file"
        ? {
            ...(one.file_types.length ? { file_types: one.file_types } : {}),
            max_files: Number(one.max_files),
            max_kb: Number(one.max_mb) * 1024,
          }
        : {}),
    };
  });
}

function Editor({ form }: { form?: FormDefinition }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [title, setTitle] = useState(form?.title ?? "");
  const [entity, setEntity] = useState<string>(form?.entity ?? "");
  const [active, setActive] = useState(form?.is_active ?? true);
  const [drafts, setDrafts] = useState(() => form?.fields.map(draft) ?? [draft()]);
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const refused = error instanceof ApiError && error.status === 422 ? error.errors : {};

  function change(update: (current: Draft[]) => Draft[]) {
    setDirty(true);
    setDrafts(update);
  }
  const set = (id: number, part: Partial<Draft>) =>
    change((current) => current.map((one) => (one.id === id ? { ...one, ...part } : one)));
  const move = (index: number, by: number) =>
    change((current) => {
      const copy = [...current];
      [copy[index], copy[index + by]] = [copy[index + by]!, copy[index]!];
      return copy;
    });

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      title: title.trim(),
      fields: fields(drafts),
      ...(entity ? {} : { is_active: active }),
      ...(form || !entity ? {} : { entity }),
    };
    try {
      if (form) await call("put", `/forms/${form.id}`, { body });
      else await call("post", "/forms", { body });
      await navigate("/forms");
    } catch (thrown) {
      setError(thrown);
      setBusy(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={save}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{t(form ? "forms.editTitle" : "forms.new")}</h1>
        <button
          type="button"
          className="btn"
          aria-pressed={preview}
          onClick={() => setPreview(!preview)}
        >
          {t("forms.preview")}
        </button>
      </div>
      {refused.entity ? (
        <p role="alert" className="font-semibold text-danger">
          {t("forms.entityTaken")}
        </p>
      ) : (
        <Problem error={error} />
      )}
      {preview && (
        <section
          aria-label={t("forms.preview")}
          className="panel flex max-w-xl flex-col gap-4 border-accent p-4"
        >
          {fields(drafts).map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={undefined}
              onChange={() => {}}
              disabled
            />
          ))}
        </section>
      )}
      <section className="panel flex flex-wrap items-end gap-3 p-4">
        <div className="grow">
          <Field
            label={t("forms.formTitle")}
            value={title}
            pattern=".*\S.*"
            maxLength={200}
            onChange={(event) => {
              setDirty(true);
              setTitle(event.target.value);
            }}
          />
        </div>
        <Select
          label={t("forms.usedAs")}
          value={entity}
          // What a form is bound to is settled when it is added.
          disabled={!!form}
          onChange={(event) => {
            setEntity(event.target.value);
            // A record has nowhere to keep a file.
            if (event.target.value) {
              change((current) =>
                current.map((one) => (one.type === "file" ? { ...one, type: "text" } : one)),
              );
            }
          }}
        >
          <option value="">{t("forms.usedAsForm")}</option>
          {(["company", "branch", "department"] as const).map((one) => (
            <option key={one} value={one}>
              {t(`forms.entity_${one}`)}
            </option>
          ))}
        </Select>
        {!entity && (
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={active}
              onChange={(event) => {
                setDirty(true);
                setActive(event.target.checked);
              }}
            />
            {t("forms.open")}
          </label>
        )}
      </section>
      <section className="panel flex flex-col gap-3 p-4">
        <h2 className="text-base font-bold">{t("forms.fields")}</h2>
        <ol className="flex flex-col gap-2">
          {drafts.map((one, index) => {
            const name = one.label || t("forms.fieldNumber", { number: index + 1 });
            const bad = Object.keys(refused).some((key) => key.startsWith(`fields.${index}.`));
            return (
              <li key={one.id} className="step">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>
                    {index + 1}. {name}
                  </strong>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      className="btn"
                      aria-label={t("forms.moveUp", { name })}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={t("forms.moveDown", { name })}
                      disabled={index === drafts.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="btn text-danger"
                      disabled={drafts.length === 1}
                      onClick={() => change((all) => all.filter((other) => other.id !== one.id))}
                    >
                      {t("person.remove")}
                      <span className="sr-only"> {name}</span>
                    </button>
                  </span>
                </div>
                {bad && (
                  <p role="alert" className="font-semibold text-danger">
                    {t("forms.checkField")}
                  </p>
                )}
                <div className="flex flex-wrap items-end gap-3">
                  <div className="grow">
                    <Field
                      label={t("forms.label")}
                      value={one.label}
                      pattern=".*\S.*"
                      maxLength={200}
                      onChange={(event) => set(one.id, { label: event.target.value })}
                    />
                  </div>
                  <Select
                    label={t("forms.type")}
                    value={one.type}
                    onChange={(event) =>
                      set(one.id, { type: event.target.value as FormField["type"] })
                    }
                  >
                    {FIELD_TYPES.filter((type) => type !== "file" || !entity).map((type) => (
                      <option key={type} value={type}>
                        {t(`forms.type_${type}`)}
                      </option>
                    ))}
                  </Select>
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={one.required}
                      onChange={(event) => set(one.id, { required: event.target.checked })}
                    />
                    {t("forms.requiredBox")}
                  </label>
                </div>
                {(one.type === "select" || one.type === "multi_select") && (
                  <label className="flex flex-col gap-1.5 font-semibold">
                    {t("forms.choices")}
                    <textarea
                      className="field py-2 font-normal"
                      rows={3}
                      required
                      value={one.options}
                      onChange={(event) => set(one.id, { options: event.target.value })}
                    />
                  </label>
                )}
                {one.type === "file" && (
                  <div className="flex flex-wrap items-end gap-3">
                    <fieldset className="flex flex-wrap items-center gap-3">
                      <legend className="mb-1.5 font-semibold">{t("forms.allowed")}</legend>
                      {Object.entries(FILE_GROUPS).map(([group, types]) => (
                        <label key={group} className="flex min-h-6 items-center gap-2">
                          <input
                            type="checkbox"
                            className="size-5 accent-primary"
                            checked={types.some((type) => one.file_types.includes(type))}
                            onChange={(event) =>
                              set(one.id, {
                                file_types: event.target.checked
                                  ? [...one.file_types, ...types]
                                  : one.file_types.filter((type) => !types.includes(type)),
                              })
                            }
                          />
                          {t(`forms.group_${group}`)}
                        </label>
                      ))}
                    </fieldset>
                    <Field
                      label={t("forms.maxFiles")}
                      type="number"
                      min={1}
                      max={10}
                      value={one.max_files}
                      onChange={(event) => set(one.id, { max_files: event.target.value })}
                    />
                    <Field
                      label={t("forms.maxSize")}
                      type="number"
                      min={1}
                      max={MAX_MB}
                      value={one.max_mb}
                      onChange={(event) => set(one.id, { max_mb: event.target.value })}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="btn self-start"
          disabled={drafts.length >= 100}
          onClick={() => change((all) => [...all, draft()])}
        >
          {t("forms.addField")}
        </button>
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton busy={busy}>{t("forms.save")}</SubmitButton>
        <Link to="/forms" className="btn">
          {t("roles.cancel")}
        </Link>
        <span className="text-muted" aria-live="polite">
          {dirty && t("forms.notSaved")}
        </span>
      </div>
    </form>
  );
}
