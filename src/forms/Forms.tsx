import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import {
  FilterInput,
  Loaded,
  Select,
  useFilters,
  useLoad,
  useMay,
  useTime,
  type Page,
} from "../admin/shared";
import { Problem } from "../auth/forms";
import { call } from "../auth/session";
import { DataTable, type Column } from "../components/DataTable";
import type { FormDefinition, FormField } from "./fields";

export function FormsPage() {
  const { t } = useTranslation();
  const may = useMay();
  const filters = useFilters();
  const builds = ["core.form.create", "core.form.update", "core.form.delete"].some(may);
  const kind = filters.get("kind") || "open";
  const list = useLoad<Page<FormDefinition>>("/forms", {
    kind,
    search: filters.get("search") || undefined,
    sort: filters.get("sort") || undefined,
    page: filters.get("page") || undefined,
  });
  const [error, setError] = useState<unknown>(null);

  async function remove(form: FormDefinition) {
    if (!window.confirm(t("forms.confirmDelete", { name: form.title }))) return;
    setError(null);
    try {
      await call("delete", `/forms/${form.id}`);
      list.reload();
    } catch (thrown) {
      setError(thrown);
    }
  }

  const columns: Column<FormDefinition>[] = [
    {
      id: "title",
      header: t("forms.formTitle"),
      meta: { sort: "title" },
      cell: ({ row: { original: form } }) => <strong>{form.title}</strong>,
    },
    { id: "fields", header: t("forms.fields"), cell: ({ row }) => row.original.fields.length },
    {
      id: "state",
      header: t("forms.state"),
      cell: ({ row: { original: form } }) =>
        form.entity ? (
          <span className="chip">{t(`forms.entity_${form.entity}`)}</span>
        ) : (
          <span className={`chip ${form.is_active ? "text-success" : "text-warning"}`}>
            {t(form.is_active ? "forms.open" : "forms.off")}
          </span>
        ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{t("list.actions")}</span>,
      cell: ({ row: { original: form } }) => (
        <span className="flex flex-wrap gap-2">
          {!form.entity && form.is_active && (
            <Link to={`/forms/${form.id}`} className="btn btn-primary">
              {t("forms.fillIn")}
              <span className="sr-only"> {form.title}</span>
            </Link>
          )}
          {may("core.form.update") && (
            <Link to={`/forms/${form.id}/edit`} className="btn">
              {t("roles.edit")}
              <span className="sr-only"> {form.title}</span>
            </Link>
          )}
          {!form.entity && may("core.submission.view") && (
            <Link to={`/forms/${form.id}/answers`} className="btn">
              {t("forms.answers")}
              <span className="sr-only"> {form.title}</span>
            </Link>
          )}
          {may("core.form.delete") && (
            <button className="btn text-danger" onClick={() => void remove(form)}>
              {t("roles.delete")}
              <span className="sr-only"> {form.title}</span>
            </button>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{t("forms.title")}</h1>
        {may("core.form.create") && (
          <Link to="/forms/new" className="btn btn-primary">
            {t("forms.new")}
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex grow flex-col gap-1.5 font-semibold">
          {t("users.search")}
          <FilterInput name="search" type="search" placeholder={t("forms.searchHint")} />
        </label>
        {builds && (
          <Select
            label={t("actions.show")}
            value={kind}
            onChange={(event) =>
              filters.set("kind", event.target.value === "open" ? "" : event.target.value)
            }
          >
            {(["open", "fields", "off"] as const).map((one) => (
              <option key={one} value={one}>
                {t(`forms.kind_${one}`)}
              </option>
            ))}
          </Select>
        )}
      </div>
      <Problem error={error} />
      <Loaded load={list}>
        {(page) => <DataTable columns={columns} page={page} none={t("forms.none")} />}
      </Loaded>
    </>
  );
}

interface Submission {
  id: string;
  submitted_by_name: string;
  created_at: string;
  answers: Record<string, unknown>;
}

export function AnswersPage() {
  const { t, i18n } = useTranslation();
  const time = useTime();
  const { id = "" } = useParams();
  const filters = useFilters();
  const form = useLoad<FormDefinition>(`/forms/${id}`);
  const list = useLoad<Page<Submission> & { files: Record<string, string> }>(
    `/forms/${id}/submissions`,
    {
      search: filters.get("search") || undefined,
      sort: filters.get("sort") || undefined,
      page: filters.get("page") || undefined,
    },
  );
  const [error, setError] = useState<unknown>(null);

  async function download(submission: string, file: string) {
    setError(null);
    try {
      const link = await call<{ url: string }>(
        "get",
        `/forms/${id}/submissions/${submission}/files/${file}/link`,
      );
      window.location.assign(link.url);
    } catch (thrown) {
      setError(thrown);
    }
  }

  function show(field: FormField, submission: Submission, files: Record<string, string>) {
    const value = submission.answers[field.key];
    if (value === undefined) return "—";
    if (field.type === "file" && Array.isArray(value)) {
      return (
        <span className="flex flex-col items-start gap-1">
          {(value as string[]).map((file) => (
            <button key={file} className="link" onClick={() => void download(submission.id, file)}>
              {files[file] ?? file}
            </button>
          ))}
        </span>
      );
    }
    if (field.type === "checkbox") return t(value ? "forms.yes" : "forms.no");
    const readable = !Number.isNaN(Date.parse(String(value)));
    if (field.type === "date" && readable) {
      // A date has no time of day, so no time zone may move it.
      return new Intl.DateTimeFormat(i18n.language, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(String(value)));
    }
    if (field.type === "datetime" && readable) return time.moment(String(value));
    if (field.type === "number" && typeof value === "number")
      return new Intl.NumberFormat(i18n.language).format(Number(value));
    return Array.isArray(value) ? value.join(", ") : String(value);
  }

  return (
    <>
      <Link to="/forms" className="link self-start">
        ← {t("forms.title")}
      </Link>
      <Loaded load={form}>
        {(definition) => (
          <>
            <h1 className="text-xl font-bold">
              {t("forms.answersOf", { name: definition.title })}
            </h1>
            <label className="flex flex-col gap-1.5 font-semibold">
              {t("users.search")}
              <FilterInput name="search" type="search" placeholder={t("forms.senderHint")} />
            </label>
            <Problem error={error} />
            <Loaded load={list}>
              {(page) => (
                <DataTable
                  page={page}
                  none={t("forms.noAnswers")}
                  defaultSort="-created_at"
                  columns={[
                    {
                      id: "from",
                      header: t("approvals.from"),
                      cell: ({ row }) => row.original.submitted_by_name,
                    },
                    {
                      id: "sent",
                      header: t("approvals.sent"),
                      meta: { sort: "created_at", desc: true },
                      cell: ({ row }) => time.moment(row.original.created_at),
                    },
                    ...definition.fields.map((field): Column<Submission> => ({
                      id: field.key,
                      header: field.label,
                      cell: ({ row }) => show(field, row.original, page.files),
                    })),
                  ]}
                />
              )}
            </Loaded>
          </>
        )}
      </Loaded>
    </>
  );
}
