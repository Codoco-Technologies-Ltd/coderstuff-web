import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Empty,
  FilterInput,
  Loaded,
  Pager,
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
  const sort = filters.get("sort") || "name";
  const users = useLoad<Page<Person>>("/users", {
    search: filters.get("search") || undefined,
    role: filters.get("role") || undefined,
    status: filters.get("status") || undefined,
    sort: filters.get("sort") || undefined,
    page: filters.get("page") || undefined,
  });
  // Without the right to see roles there is simply no role filter.
  const roles = useLoad<{ data: Role[] }>("/roles");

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
          <section className="panel flex flex-col gap-3 p-4">
            {page.data.length === 0 ? (
              <Empty title={t("users.none")}>
                <Link to="/users" className="btn">
                  {t("list.clear")}
                </Link>
              </Empty>
            ) : (
              <table className="cards">
                <thead>
                  <tr>
                    <th aria-sort={sort === "name" ? "ascending" : "descending"}>
                      <button onClick={() => filters.set("sort", sort === "name" ? "-name" : "")}>
                        {t("field.name")} <span aria-hidden>{sort === "name" ? "↑" : "↓"}</span>
                      </button>
                    </th>
                    <th>{t("users.signsIn")}</th>
                    <th>{t("users.roles")}</th>
                    <th>{t("users.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {page.data.map((person) => (
                    <tr key={person.id}>
                      <td data-label={t("field.name")}>
                        <Link to={`/users/${person.id}`} className="link">
                          {person.name}
                        </Link>
                      </td>
                      <td data-label={t("users.signsIn")} className="break-all">
                        {person.sign_in ?? "—"}
                      </td>
                      <td data-label={t("users.roles")}>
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
                      </td>
                      <td data-label={t("users.status")}>
                        <StatusChip status={person.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <Pager page={page} onPage={(next) => filters.set("page", String(next))} />
          </section>
        )}
      </Loaded>
    </>
  );
}
