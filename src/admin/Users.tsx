import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { DataTable, type Column } from "../components/DataTable";
import {
  FilterInput,
  Loaded,
  Select,
  useFilters,
  useLoad,
  type Page,
  type Person,
  type Role,
} from "./shared";

export function StatusChip({ status }: { status: Person["status"] }) {
  const { t } = useTranslation();
  return (
    <span className={`chip ${status === "active" ? "text-success" : "text-warning"}`}>
      {status === "active" && "✓ "}
      {t(`users.${status}`)}
    </span>
  );
}

export function UsersPage() {
  const { t } = useTranslation();
  const filters = useFilters();
  const users = useLoad<Page<Person>>("/users", {
    search: filters.get("search") || undefined,
    role: filters.get("role") || undefined,
    status: filters.get("status") || undefined,
    sort: filters.get("sort") || undefined,
    page: filters.get("page") || undefined,
  });
  // Without the right to see roles there is simply no role filter.
  const roles = useLoad<{ data: Role[] }>("/roles");
  const columns: Column<Person>[] = [
    {
      id: "name",
      header: t("field.name"),
      meta: { sort: "name" },
      cell: ({ row }) => (
        <Link to={`/users/${row.original.id}`} className="link">
          {row.original.name}
        </Link>
      ),
    },
    { id: "signsIn", header: t("users.signsIn"), cell: ({ row }) => row.original.sign_in ?? "—" },
    {
      id: "roles",
      header: t("users.roles"),
      cell: ({ row: { original: person } }) => (
        <span className="inline-flex flex-wrap gap-1">
          {person.is_owner && <span className="chip">{t("users.owner")}</span>}
          {person.roles.map((role) => (
            <span key={role.id} className="chip">
              {role.name}
            </span>
          ))}
          {!person.is_owner && person.roles.length === 0 && (
            <span className="text-muted">{t("users.noRole")}</span>
          )}
        </span>
      ),
    },
    {
      id: "status",
      header: t("users.status"),
      cell: ({ row }) => <StatusChip status={row.original.status} />,
    },
  ];

  return (
    <>
      <h1 className="text-xl font-bold">{t("users.title")}</h1>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1.5 font-semibold">
          {t("users.search")}
          <FilterInput name="search" type="search" placeholder={t("users.searchHint")} />
        </label>
        {roles.data && (
          <Select
            label={t("users.role")}
            value={filters.get("role")}
            onChange={(event) => filters.set("role", event.target.value)}
          >
            <option value="">{t("users.allRoles")}</option>
            {roles.data.data.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </Select>
        )}
        <Select
          label={t("users.status")}
          value={filters.get("status") || "active"}
          onChange={(event) =>
            filters.set("status", event.target.value === "active" ? "" : event.target.value)
          }
        >
          {(["active", "suspended", "removed", "all"] as const).map((status) => (
            <option key={status} value={status}>
              {t(`users.${status}`)}
            </option>
          ))}
        </Select>
      </div>
      <Loaded load={users}>
        {(page) => (
          <DataTable columns={columns} page={page} defaultSort="name" none={t("users.none")} />
        )}
      </Loaded>
    </>
  );
}
