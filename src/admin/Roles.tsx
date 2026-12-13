import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Field, Problem, SubmitButton } from "../auth/forms";
import { call, useSession } from "../auth/session";
import { StateView } from "../components/StateView";
import { Loaded, useLoad, useMay, usePermissionName, type Permission, type Role } from "./shared";

const SCOPES = ["self", "reports", "team", "department", "branch", "company", "tenant"];

export function RolesPage() {
  const { t } = useTranslation();
  const may = useMay();
  const roles = useLoad<{ data: Role[] }>("/roles");
  const [error, setError] = useState<unknown>(null);

  async function remove(role: Role) {
    if (!window.confirm(t("roles.confirmDelete", { name: role.name }))) return;
    setError(null);
    try {
      await call("delete", `/roles/${role.id}`);
      roles.reload();
    } catch (thrown) {
      setError(thrown);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{t("roles.title")}</h1>
        {may("core.role.create") && (
          <Link to="/roles/new" className="btn btn-primary">
            {t("roles.new")}
          </Link>
        )}
      </div>
      <Problem error={error} />
      <Loaded load={roles}>
        {({ data }) => (
          <section className="panel flex flex-col gap-3 p-4">
            <table className="cards">
              <thead>
                <tr>
                  <th>{t("users.role")}</th>
                  <th>{t("roles.type")}</th>
                  <th>{t("roles.allows")}</th>
                  <th>
                    <span className="sr-only">{t("list.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((role) => (
                  <tr key={role.id}>
                    <td data-label={t("users.role")} className="font-semibold">
                      {role.name}
                    </td>
                    <td data-label={t("roles.type")}>
                      {role.is_system ? (
                        <span className="chip">{t("roles.builtIn")}</span>
                      ) : (
                        t("roles.yours")
                      )}
                    </td>
                    <td data-label={t("roles.allows")}>
                      {t("roles.actions", { count: role.permissions.length })}
                    </td>
                    <td>
                      <span className="flex flex-wrap gap-2">
                        <Link to={`/roles/${role.id}`} className="btn">
                          {t(
                            !role.is_system && may("core.role.update")
                              ? "roles.edit"
                              : "roles.view",
                          )}
                          <span className="sr-only"> {role.name}</span>
                        </Link>
                        {role.is_system && may("core.role.create") && (
                          <Link to={`/roles/new?copy=${role.id}`} className="btn">
                            {t("roles.copy")}
                            <span className="sr-only"> {role.name}</span>
                          </Link>
                        )}
                        {!role.is_system && may("core.role.delete") && (
                          <button className="btn text-danger" onClick={() => void remove(role)}>
                            {t("roles.delete")}
                            <span className="sr-only"> {role.name}</span>
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-muted">{t("roles.note")}</p>
          </section>
        )}
      </Loaded>
    </>
  );
}

export function RolePage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const source = id === "new" ? params.get("copy") : id;
  const roles = useLoad<{ data: Role[] }>("/roles");
  const permissions = useLoad<{ data: Permission[] }>("/permissions");

  return (
    <>
      <Link to="/roles" className="link self-start">
        ← {t("roles.title")}
      </Link>
      <Loaded load={roles}>
        {(all) => (
          <Loaded load={permissions}>
            {(list) => {
              const found = all.data.find((role) => role.id === source);
              if (id !== "new" && !found) return <StateView state="notFound" />;
              return (
                <Editor
                  // A new address is a new form: nothing typed for one role carries to another.
                  key={`${id} ${source}`}
                  role={id === "new" ? null : found!}
                  start={found}
                  permissions={list.data}
                />
              );
            }}
          </Loaded>
        )}
      </Loaded>
    </>
  );
}

function Editor({
  role,
  start,
  permissions,
}: {
  /** The role being changed, or null for a new one. */
  role: Role | null;
  /** What the form begins with: the role itself, or the one being copied. */
  start?: Role;
  permissions: Permission[];
}) {
  const { t } = useTranslation();
  const may = useMay();
  const { me } = useSession();
  const label = usePermissionName();
  const navigate = useNavigate();
  const initialName = role?.name ?? (start ? t("roles.copyOf", { name: start.name }) : "");
  const initial: Record<string, string> = Object.fromEntries(
    start?.permissions.map((row) => [row.permission, row.scope]) ?? [],
  );
  const [name, setName] = useState(initialName);
  const [chosen, setChosen] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const readOnly = role ? role.is_system || !may("core.role.update") : !may("core.role.create");
  const changes =
    permissions.filter(({ key }) => (chosen[key] ?? "") !== (initial[key] ?? "")).length +
    (name === initialName ? 0 : 1);
  const modules = [...new Set(permissions.map((permission) => permission.module))];

  function choose(key: string, scope: string) {
    setChosen((current) => {
      const next = { ...current };
      if (scope) next[key] = scope;
      else delete next[key];
      return next;
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      name,
      permissions: Object.entries(chosen).map(([permission, scope]) => ({ permission, scope })),
    };
    try {
      if (role) await call("put", `/roles/${role.id}`, { body });
      else await call("post", "/roles", { body });
      await navigate("/roles");
    } catch (thrown) {
      setError(thrown);
      setBusy(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={save}>
      <h1 className="text-xl font-bold">{role ? role.name : t("roles.new")}</h1>
      {role?.is_system && <p className="text-muted">{t("roles.note")}</p>}
      <Problem error={error} />
      <section className="panel flex max-w-md flex-col gap-3 p-4">
        <Field
          label={t("roles.name")}
          value={name}
          maxLength={100}
          disabled={readOnly}
          onChange={(event) => setName(event.target.value)}
        />
      </section>
      {modules.map((module) => (
        <fieldset key={module} className="panel flex min-w-0 flex-col p-4">
          <legend className="sr-only">{t(`module.${module}`, { defaultValue: module })}</legend>
          <h2 className="pb-2 text-base font-bold" aria-hidden>
            {t(`module.${module}`, { defaultValue: module })}
          </h2>
          {permissions
            .filter((permission) => permission.module === module)
            .map((permission) => {
              // Administration is all or nothing; records can be reached in part.
              const simple = module === "core";
              // Nobody gives what they do not hold; an existing role may keep what it already has.
              const held =
                !simple ||
                me?.is_owner ||
                may(permission.key) ||
                !!(role && initial[permission.key]);
              const id = `perm-${permission.key}`;
              return (
                <div
                  key={permission.key}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"
                >
                  <div>
                    <label htmlFor={id}>{label(permission)}</label>
                    {permission.sensitive && (
                      <span className="chip ms-2 text-warning">{t("roles.sensitive")}</span>
                    )}
                    {!held && !readOnly && <p className="text-muted">{t("roles.notHeld")}</p>}
                  </div>
                  {simple ? (
                    <input
                      id={id}
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={!!chosen[permission.key]}
                      disabled={readOnly || (!held && !chosen[permission.key])}
                      onChange={(event) =>
                        choose(permission.key, event.target.checked ? "tenant" : "")
                      }
                    />
                  ) : (
                    <select
                      id={id}
                      className="field w-auto"
                      value={chosen[permission.key] ?? ""}
                      disabled={readOnly}
                      onChange={(event) => choose(permission.key, event.target.value)}
                    >
                      <option value="">{t("scope.none")}</option>
                      {SCOPES.map((scope) => (
                        <option key={scope} value={scope}>
                          {t(`scope.${scope}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
        </fieldset>
      ))}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton busy={busy}>{t("roles.save")}</SubmitButton>
          <Link to="/roles" className="btn">
            {t("roles.cancel")}
          </Link>
          <span className="text-muted" aria-live="polite">
            {changes > 0 && t("roles.unsaved", { count: changes })}
          </span>
        </div>
      )}
    </form>
  );
}
