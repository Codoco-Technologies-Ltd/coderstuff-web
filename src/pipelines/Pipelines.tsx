import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  FilterInput,
  Loaded,
  Select,
  useFilters,
  useLoad,
  useMay,
  type Page,
} from "../admin/shared";
import { REQUEST_TYPES, useTypeName } from "../approvals/shared";
import { Problem } from "../auth/forms";
import { call } from "../auth/session";
import { DataTable, type Column } from "../components/DataTable";

export interface Who {
  type: "user" | "role";
  id: string;
}

export interface Condition {
  field: string;
  op: string;
  value: unknown;
}

export interface Pipeline {
  id: string;
  request_type: string;
  name: string;
  priority: number;
  is_active: boolean;
  version: number;
  conditions: Condition[];
  steps: {
    name: string;
    mode: "any" | "all";
    approvers: Who[];
    escalate_after_hours?: number;
    escalate_to?: Who[];
  }[];
}

export const shown = (value: unknown) => (Array.isArray(value) ? value.join(", ") : String(value));

export function PipelinesPage() {
  const { t } = useTranslation();
  const may = useMay();
  const typeName = useTypeName();
  const filters = useFilters();
  const list = useLoad<Page<Pipeline>>("/pipelines", {
    request_type: filters.get("request_type") || undefined,
    search: filters.get("search") || undefined,
    sort: filters.get("sort") || undefined,
    page: filters.get("page") || undefined,
  });
  const [error, setError] = useState<unknown>(null);

  async function remove(pipeline: Pipeline) {
    if (!window.confirm(t("pipelines.confirmDelete", { name: pipeline.name }))) return;
    setError(null);
    try {
      await call("delete", `/pipelines/${pipeline.id}`);
      list.reload();
    } catch (thrown) {
      setError(thrown);
    }
  }

  const columns: Column<Pipeline>[] = [
    {
      id: "name",
      header: t("field.name"),
      meta: { sort: "name" },
      cell: ({ row }) => (
        <Link to={`/pipelines/${row.original.id}`} className="link">
          {row.original.name}
        </Link>
      ),
    },
    {
      id: "type",
      header: t("pipelines.for"),
      cell: ({ row }) => typeName(row.original.request_type),
    },
    {
      id: "when",
      header: t("pipelines.when"),
      cell: ({ row }) =>
        row.original.conditions.length
          ? row.original.conditions
              .map((one) => `${one.field} ${t(`pipelines.op_${one.op}`)} ${shown(one.value)}`)
              .join(", ")
          : t("pipelines.always"),
    },
    {
      id: "route",
      header: t("approvals.route"),
      cell: ({ row }) => row.original.steps.map((step) => step.name).join(" → "),
    },
    { id: "order", header: t("pipelines.order"), cell: ({ row }) => row.original.priority },
    {
      id: "state",
      header: t("forms.state"),
      cell: ({ row }) => (
        <span className={`chip ${row.original.is_active ? "text-success" : "text-warning"}`}>
          {t(row.original.is_active ? "pipelines.on" : "pipelines.off")}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{t("list.actions")}</span>,
      cell: ({ row }) =>
        may("core.pipeline.delete") && (
          <button className="btn text-danger" onClick={() => void remove(row.original)}>
            {t("roles.delete")}
            <span className="sr-only"> {row.original.name}</span>
          </button>
        ),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{t("pipelines.title")}</h1>
        {may("core.pipeline.create") && (
          <Link to="/pipelines/new" className="btn btn-primary">
            {t("pipelines.new")}
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex grow flex-col gap-1.5 font-semibold">
          {t("users.search")}
          <FilterInput name="search" type="search" placeholder={t("field.name")} />
        </label>
        <Select
          label={t("pipelines.for")}
          value={filters.get("request_type")}
          onChange={(event) => filters.set("request_type", event.target.value)}
        >
          <option value="">{t("approvals.allTypes")}</option>
          {REQUEST_TYPES.map((type) => (
            <option key={type} value={type}>
              {typeName(type)}
            </option>
          ))}
        </Select>
      </div>
      <Problem error={error} />
      <Loaded load={list}>
        {(page) => (
          <DataTable columns={columns} page={page} none={t("pipelines.none")}>
            <p className="text-muted">{t("pipelines.note")}</p>
          </DataTable>
        )}
      </Loaded>
    </>
  );
}
