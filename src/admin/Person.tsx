import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Field, Problem, SubmitButton, useSubmit, value } from "../auth/forms";
import { call } from "../auth/session";
import {
  Empty,
  Loaded,
  Select,
  useLoad,
  useMay,
  usePermissionName,
  useTime,
  type Page,
  type Permission,
  type Person,
  type Role,
} from "./shared";
import { StatusChip } from "./Users";

interface Assignment {
  id: string;
  role_id: string;
  role: string;
  expires_at: string | null;
  reason: string | null;
  granted_by_name: string | null;
}

interface Way {
  via: "owner" | "role" | "delegation";
  name: string | null;
  scope: string;
  units: string[];
  until: string | null;
}

interface Answer {
  allowed: "yes" | "some" | "no";
  reason: "suspended" | "removed" | "needs_company_wide" | null;
  ways: Way[];
  roles: string[];
}

export function PersonPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const person = useLoad<Person>(`/users/${id}`);

  return (
    <>
      <Link to="/users" className="link self-start">
        ← {t("users.title")}
      </Link>
      <Loaded load={person}>
        {(found) => (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-xl font-bold">{found.name}</h1>
              <StatusChip status={found.status} />
            </div>
            {found.sign_in && <p className="break-all text-muted">{found.sign_in}</p>}
            <Access person={found} />
          </>
        )}
      </Loaded>
    </>
  );
}

function Access({ person }: { person: Person }) {
  const [version, setVersion] = useState(0);
  return (
    <>
      <Roles person={person} onChanged={() => setVersion((count) => count + 1)} />
      <Checker person={person} version={version} />
    </>
  );
}

function Roles({ person, onChanged }: { person: Person; onChanged: () => void }) {
  const { t } = useTranslation();
  const may = useMay();
  const time = useTime();
  const held = useLoad<Page<Assignment>>("/assignments", { user_id: person.id });
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");

  async function remove(assignment: Assignment) {
    if (!window.confirm(t("person.confirmRemove", { role: assignment.role, name: person.name }))) {
      return;
    }
    setError(null);
    setNotice("");
    try {
      await call("delete", `/assignments/${assignment.id}`);
      setNotice(t("person.removed"));
      held.reload();
      onChanged();
    } catch (thrown) {
      setError(thrown);
    }
  }

  return (
    <section className="panel flex flex-col gap-3 p-4">
      <h2 className="text-base font-bold">{t("users.roles")}</h2>
      {person.is_owner && <p className="text-muted">{t("person.isOwner")}</p>}
      {notice && <p role="status">✓ {notice}</p>}
      <Problem error={error} />
      <Loaded load={held}>
        {(page) =>
          page.data.length === 0 ? (
            <Empty title={t("users.noRole")} />
          ) : (
            <table className="cards">
              <thead>
                <tr>
                  <th>{t("users.role")}</th>
                  <th>{t("person.until")}</th>
                  <th>{t("person.why")}</th>
                  <th>{t("person.givenBy")}</th>
                  <th>
                    <span className="sr-only">{t("list.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.data.map((assignment) => (
                  <tr key={assignment.id}>
                    <td data-label={t("users.role")} className="font-semibold">
                      {assignment.role}
                    </td>
                    <td data-label={t("person.until")}>
                      {assignment.expires_at ? time.date(assignment.expires_at) : t("person.noEnd")}
                    </td>
                    <td data-label={t("person.why")}>{assignment.reason ?? "—"}</td>
                    <td data-label={t("person.givenBy")}>{assignment.granted_by_name ?? "—"}</td>
                    <td>
                      {may("core.assignment.delete") && (
                        <button className="btn text-danger" onClick={() => void remove(assignment)}>
                          {t("person.remove")}
                          <span className="sr-only"> {assignment.role}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </Loaded>
      {may("core.assignment.create") && person.status === "active" && (
        <Give
          person={person}
          onGiven={() => {
            setError(null);
            setNotice(t("person.given"));
            held.reload();
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function Give({ person, onGiven }: { person: Person; onGiven: () => void }) {
  const { t } = useTranslation();
  const roles = useLoad<{ data: Role[] }>("/roles");
  const [until, setUntil] = useState("");
  const form = useSubmit(async (data, element) => {
    await call("post", "/assignments", {
      body: {
        user_id: person.id,
        role_id: value(data, "role"),
        // To the end of that day, where the person choosing it is.
        ...(until && { expires_at: new Date(`${until}T23:59:59`).toISOString() }),
        ...(value(data, "reason") && { reason: value(data, "reason") }),
      },
    });
    element.reset();
    setUntil("");
    onGiven();
  });

  return (
    <Loaded load={roles}>
      {(all) => (
        <form className="flex flex-col gap-3 border-t border-line pt-3" onSubmit={form.onSubmit}>
          <h3 className="font-bold">{t("person.give")}</h3>
          <Problem error={form.error} />
          <div className="flex flex-wrap items-end gap-3">
            <Select label={t("users.role")} name="role" required defaultValue="">
              <option value="" disabled>
                {t("person.choose")}
              </option>
              {all.data
                // Ownership is transferred, never assigned.
                .filter((role) => role.key !== "owner")
                .map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
            </Select>
            <Field
              label={t("person.untilOptional")}
              type="date"
              min={new Date().toLocaleDateString("en-CA")}
              required={false}
              value={until}
              onChange={(event) => setUntil(event.target.value)}
            />
            <Field
              label={t("person.whyRule")}
              name="reason"
              required={until !== ""}
              maxLength={500}
            />
            <SubmitButton busy={form.busy}>{t("person.giveSubmit")}</SubmitButton>
          </div>
        </form>
      )}
    </Loaded>
  );
}

function Checker({ person, version }: { person: Person; version: number }) {
  const { t } = useTranslation();
  const name = usePermissionName();
  const permissions = useLoad<{ data: Permission[] }>("/permissions");
  const [answer, setAnswer] = useState<(Answer & { version: number }) | null>(null);
  const form = useSubmit(async (data) => {
    setAnswer(null);
    const query = { user_id: person.id, permission: value(data, "permission") };
    setAnswer({ ...(await call<Answer>("get", "/access/explain", { query })), version });
  });

  return (
    <section className="panel flex flex-col gap-3 p-4">
      <h2 className="text-base font-bold">{t("check.title", { name: person.name })}</h2>
      <Loaded load={permissions}>
        {(all) => (
          <form className="flex flex-wrap items-end gap-3" onSubmit={form.onSubmit}>
            <Select
              label={t("check.action")}
              name="permission"
              required
              defaultValue=""
              onChange={() => setAnswer(null)}
            >
              <option value="" disabled>
                {t("person.choose")}
              </option>
              {all.data.map((permission) => (
                <option key={permission.key} value={permission.key}>
                  {name(permission)}
                </option>
              ))}
            </Select>
            <button className="btn" disabled={form.busy}>
              {t("check.submit")}
            </button>
          </form>
        )}
      </Loaded>
      <Problem error={form.error} />
      <div role="status">
        {answer?.version === version && <Result answer={answer} name={person.name} />}
      </div>
    </section>
  );
}

function Result({ answer, name }: { answer: Answer; name: string }) {
  const { t } = useTranslation();
  const time = useTime();
  const tone = { yes: "text-success", some: "text-warning", no: "text-danger" }[answer.allowed];

  const way = (found: Way) =>
    [
      found.via === "owner" ? t("check.owner") : t(`check.via_${found.via}`, { name: found.name }),
      found.via !== "owner" && t(`scope.${found.scope}`),
      found.units.length > 0 && t("check.units"),
      found.until && t("check.until", { date: time.date(found.until) }),
    ]
      .filter(Boolean)
      .join(" · ");
  // These reach nothing until the company's organisation is recorded.
  const waiting = answer.ways.some((found) =>
    ["reports", "team", "department", "branch", "company"].includes(found.scope),
  );

  return (
    <div className={`rounded-[10px] border p-3 ${tone}`}>
      <p className="font-bold">
        {answer.allowed === "no" ? "✕ " : "✓ "}
        {t(`check.${answer.allowed}`)}
      </p>
      <div className="flex flex-col gap-1 text-fg">
        {answer.ways.map((found, index) => (
          <p key={index}>{way(found)}</p>
        ))}
        {answer.ways.some((found) => found.via === "delegation") && <p>{t("check.borrowed")}</p>}
        {answer.allowed === "some" && waiting && <p>{t("check.notYet")}</p>}
        {answer.reason && <p>{t(`check.reason_${answer.reason}`, { name })}</p>}
        {answer.allowed === "no" && !answer.reason && <p>{t("check.noRole", { name })}</p>}
        {answer.allowed === "no" && answer.roles.length > 0 && (
          <p>{t("check.rolesThatDo", { roles: answer.roles.join(", ") })}</p>
        )}
      </div>
    </div>
  );
}
