import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import {
  Loaded,
  Select,
  useLoad,
  useMay,
  type Page,
  type Person,
  type Role,
} from "../admin/shared";
import { REQUEST_TYPES, useTypeName } from "../approvals/shared";
import { Field, Problem, SubmitButton, useSubmit, value as read } from "../auth/forms";
import { call } from "../auth/session";
import { StateView } from "../components/StateView";
import { type Pipeline, shown, type Who } from "./Pipelines";

const OPERATORS = ["eq", "neq", "gt", "gte", "lt", "lte", "in"];

type Saved = Pipeline & { names: Record<string, string> };

export function DesignerPage() {
  const { t } = useTranslation();
  const may = useMay();
  const { id = "" } = useParams();
  const load = useLoad<Saved>(id === "new" ? null : `/pipelines/${id}`);

  return (
    <>
      <Link to="/pipelines" className="link self-start">
        ← {t("pipelines.title")}
      </Link>
      {id !== "new" ? (
        <Loaded load={load}>{(saved) => <Designer key={saved.id} saved={saved} />}</Loaded>
      ) : may("core.pipeline.create") ? (
        <Designer key="new" />
      ) : (
        <StateView state="forbidden" />
      )}
    </>
  );
}

interface Step {
  id: number;
  name: string;
  mode: "any" | "all";
  approvers: Who[];
  hours: string;
  escalate_to: Who[];
}

let next = 0;
const step = (from?: Pipeline["steps"][number]): Step => ({
  id: next++,
  name: from?.name ?? "",
  mode: from?.mode ?? "any",
  approvers: from?.approvers ?? [],
  hours: from?.escalate_after_hours ? String(from.escalate_after_hours) : "",
  escalate_to: from?.escalate_to ?? [],
});

function Designer({ saved }: { saved?: Saved }) {
  const { t } = useTranslation();
  const may = useMay();
  const navigate = useNavigate();
  const typeName = useTypeName();
  const [name, setName] = useState(saved?.name ?? "");
  const [type, setType] = useState(saved?.request_type ?? "leave");
  const [priority, setPriority] = useState(String(saved?.priority ?? 100));
  const [active, setActive] = useState(saved?.is_active ?? true);
  const [conditions, setConditions] = useState(saved?.conditions ?? []);
  const [steps, setSteps] = useState(() => saved?.steps.map(step) ?? [step()]);
  const [names, setNames] = useState<Record<string, string>>(saved?.names ?? {});
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const readOnly = !may(saved ? "core.pipeline.update" : "core.pipeline.create");

  const set = (id: number, part: Partial<Step>) =>
    setSteps((all) => all.map((one) => (one.id === id ? { ...one, ...part } : one)));
  const move = (index: number, by: number) =>
    setSteps((all) => {
      const copy = [...all];
      [copy[index], copy[index + by]] = [copy[index + by]!, copy[index]!];
      return copy;
    });
  const setCondition = (index: number, part: object) =>
    setConditions((all) => all.map((one, at) => (at === index ? { ...one, ...part } : one)));
  const named = (id: string, label: string) => setNames((all) => ({ ...all, [id]: label }));
  // Someone to ask, and passing on needs both a time and someone to pass to.
  const problem = (one: Step) =>
    !one.approvers.length
      ? t("pipelines.needApprover")
      : !!one.hours !== one.escalate_to.length > 0
        ? t("pipelines.needBoth")
        : null;

  async function save(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (steps.some(problem)) return;
    setBusy(true);
    setError(null);
    const body = {
      request_type: type,
      name: name.trim(),
      priority: Number(priority),
      is_active: active,
      conditions: conditions.map((one) => ({
        ...one,
        value:
          one.op === "in" && !Array.isArray(one.value)
            ? String(one.value)
                .split(",")
                .map((part) => part.trim())
                .filter(Boolean)
            : one.op !== "in" && Array.isArray(one.value)
              ? shown(one.value)
              : one.value,
      })),
      steps: steps.map(({ name, mode, approvers, hours, escalate_to }) => ({
        name: name.trim(),
        mode,
        approvers,
        ...(hours ? { escalate_after_hours: Number(hours), escalate_to } : {}),
      })),
    };
    try {
      if (saved) await call("put", `/pipelines/${saved.id}`, { body });
      else await call("post", "/pipelines", { body });
      await navigate("/pipelines");
    } catch (thrown) {
      setError(thrown);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{saved ? saved.name : t("pipelines.new")}</h1>
        {saved && <span className="chip">{t("pipelines.version", { number: saved.version })}</span>}
      </div>
      <Problem error={error} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <form className="min-w-0" onSubmit={save}>
          <fieldset className="flex min-w-0 flex-col gap-4" disabled={readOnly}>
            <section className="panel flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="grow">
                  <Field
                    label={t("field.name")}
                    value={name}
                    pattern=".*\S.*"
                    maxLength={200}
                    onChange={(event) => setName(event.target.value)}
                  />
                </div>
                <Field
                  label={t("pipelines.for")}
                  value={type}
                  list="request-types"
                  pattern="[a-z][a-z0-9_.]{0,59}"
                  title={t("pipelines.typeRule")}
                  onChange={(event) => setType(event.target.value)}
                />
                <datalist id="request-types">
                  {REQUEST_TYPES.map((one) => (
                    <option key={one} value={one}>
                      {typeName(one)}
                    </option>
                  ))}
                </datalist>
                <div className="w-24">
                  <Field
                    label={t("pipelines.order")}
                    type="number"
                    min={0}
                    max={1000}
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                  />
                </div>
                <label className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-5 accent-primary"
                    checked={active}
                    onChange={(event) => setActive(event.target.checked)}
                  />
                  {t("pipelines.on")}
                </label>
              </div>
              <h2 className="text-base font-bold">{t("pipelines.whenUsed")}</h2>
              {conditions.length === 0 && <p className="text-muted">{t("pipelines.always")}</p>}
              {conditions.map((condition, index) => (
                <div key={index} className="flex flex-wrap items-end gap-3">
                  <Field
                    label={t("pipelines.fact")}
                    value={condition.field}
                    pattern="[a-z][a-z0-9_]{0,49}"
                    title={t("pipelines.factRule")}
                    onChange={(event) => setCondition(index, { field: event.target.value })}
                  />
                  <Select
                    label={t("pipelines.is")}
                    value={condition.op}
                    onChange={(event) => setCondition(index, { op: event.target.value })}
                  >
                    {OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {t(`pipelines.op_${op}`)}
                      </option>
                    ))}
                  </Select>
                  <Field
                    label={t(condition.op === "in" ? "pipelines.values" : "pipelines.value")}
                    value={shown(condition.value)}
                    onChange={(event) => setCondition(index, { value: event.target.value })}
                  />
                  <button
                    type="button"
                    className="btn text-danger"
                    onClick={() => setConditions((all) => all.filter((_, at) => at !== index))}
                  >
                    {t("person.remove")}
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn self-start"
                onClick={() => setConditions((all) => [...all, { field: "", op: "eq", value: "" }])}
              >
                {t("pipelines.addCondition")}
              </button>
            </section>
            <section className="panel flex flex-col gap-3 p-4">
              <h2 className="text-base font-bold">{t("approvals.route")}</h2>
              <ol className="route">
                {steps.map((one, index) => {
                  const label = one.name || t("pipelines.stepNumber", { number: index + 1 });
                  return (
                    <li key={one.id}>
                      <div className="step">
                        <div className="flex flex-wrap items-end justify-between gap-2">
                          <div className="grow">
                            <Field
                              label={t("pipelines.stepName")}
                              value={one.name}
                              pattern=".*\S.*"
                              maxLength={100}
                              onChange={(event) => set(one.id, { name: event.target.value })}
                            />
                          </div>
                          <span className="flex gap-2">
                            <button
                              type="button"
                              className="btn"
                              aria-label={t("forms.moveUp", { name: label })}
                              disabled={index === 0}
                              onClick={() => move(index, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={t("forms.moveDown", { name: label })}
                              disabled={index === steps.length - 1}
                              onClick={() => move(index, 1)}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="btn text-danger"
                              disabled={steps.length === 1}
                              onClick={() => setSteps((all) => all.filter((x) => x.id !== one.id))}
                            >
                              {t("person.remove")}
                              <span className="sr-only"> {label}</span>
                            </button>
                          </span>
                        </div>
                        {checked && problem(one) && (
                          <p role="alert" className="font-semibold text-danger">
                            {problem(one)}
                          </p>
                        )}
                        <People
                          label={t("pipelines.askedIn", { name: label })}
                          chosen={one.approvers}
                          names={names}
                          named={named}
                          onChange={(approvers) => set(one.id, { approvers })}
                        />
                        <div className="flex flex-wrap items-end gap-3">
                          <Select
                            label={t("pipelines.passes")}
                            value={one.mode}
                            onChange={(event) =>
                              set(one.id, { mode: event.target.value as Step["mode"] })
                            }
                          >
                            <option value="any">{t("pipelines.passes_any")}</option>
                            <option value="all">{t("pipelines.passes_all")}</option>
                          </Select>
                          <Field
                            label={t("pipelines.hours")}
                            type="number"
                            min={1}
                            max={720}
                            required={false}
                            placeholder={t("pipelines.never")}
                            value={one.hours}
                            onChange={(event) => set(one.id, { hours: event.target.value })}
                          />
                        </div>
                        {(one.hours || one.escalate_to.length > 0) && (
                          <People
                            label={t("pipelines.thenAsk", { name: label })}
                            chosen={one.escalate_to}
                            names={names}
                            named={named}
                            onChange={(escalate_to) => set(one.id, { escalate_to })}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <button
                type="button"
                className="btn self-start"
                disabled={steps.length >= 10}
                onClick={() => setSteps((all) => [...all, step()])}
              >
                {t("pipelines.addStep")}
              </button>
            </section>
            {!readOnly && (
              <div className="flex flex-wrap items-center gap-3">
                <SubmitButton busy={busy}>
                  {saved
                    ? t("pipelines.saveVersion", { number: saved.version + 1 })
                    : t("pipelines.save")}
                </SubmitButton>
                <Link to="/pipelines" className="btn">
                  {t("roles.cancel")}
                </Link>
                {saved && (
                  <span className="text-muted">
                    {t("pipelines.running", { number: saved.version })}
                  </span>
                )}
              </div>
            )}
          </fieldset>
        </form>
        {may("core.pipeline.view") && (
          <Test
            type={type}
            facts={[...new Set(conditions.map((one) => one.field))].filter(Boolean)}
          />
        )}
      </div>
    </>
  );
}

/** Picks who is asked, out of roles and the people a search finds. */
function People({
  label,
  chosen,
  names,
  named,
  onChange,
}: {
  label: string;
  chosen: Who[];
  names: Record<string, string>;
  named: (id: string, name: string) => void;
  onChange: (chosen: Who[]) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  // Without the right to see people or roles, that list is simply missing.
  const roles = useLoad<{ data: Role[] }>("/roles");
  const people = useLoad<Page<Person>>("/users", { search: search || undefined });
  const free = (id: string) => !chosen.some((one) => one.id === id);

  function add(picked: string) {
    const [type, id] = picked.split(":") as [Who["type"], string];
    const list = type === "role" ? roles.data?.data : people.data?.data;
    named(id, list?.find((one) => one.id === id)?.name ?? id);
    onChange([...chosen, { type, id }]);
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1.5 font-semibold">{label}</legend>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {chosen.map((one) => {
            const name = names[one.id] ?? t("audit.unknown");
            return (
              <li key={one.id} className="chip inline-flex items-center gap-1">
                {one.type === "role" ? t("pipelines.role", { name }) : name}
                <button
                  type="button"
                  className="min-h-6 min-w-6"
                  aria-label={t("pipelines.removeWho", { name })}
                  onClick={() => onChange(chosen.filter((other) => other.id !== one.id))}
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          className="field w-48"
          value={search}
          aria-label={t("pipelines.findPerson", { name: label })}
          placeholder={t("pipelines.findHint")}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="field w-64"
          value=""
          aria-label={t("pipelines.addWho", { name: label })}
          onChange={(event) => add(event.target.value)}
        >
          <option value="">{t("pipelines.addWhoHint")}</option>
          <optgroup label={t("users.roles")}>
            {roles.data?.data
              .filter((role) => free(role.id))
              .map((role) => (
                <option key={role.id} value={`role:${role.id}`}>
                  {role.name}
                </option>
              ))}
          </optgroup>
          <optgroup label={t("users.title")}>
            {people.data?.data
              .filter((person) => free(person.id))
              .map((person) => (
                <option key={person.id} value={`user:${person.id}`}>
                  {person.name}
                </option>
              ))}
          </optgroup>
        </select>
      </div>
    </fieldset>
  );
}

interface Route {
  name: string;
  version: number;
  steps: { name: string; approvers: { id: string; name: string }[] }[];
}

/** Asks the server where a request with these facts would go, going by what is saved. */
function Test({ type, facts }: { type: string; facts: string[] }) {
  const { t } = useTranslation();
  const people = useLoad<Page<Person>>("/users");
  const [route, setRoute] = useState<Route | null>();
  const { busy, error, onSubmit } = useSubmit(async (data) => {
    const answer = await call<{ route: Route | null }>("post", "/pipelines/test", {
      body: {
        request_type: type,
        requested_by: read(data, "requested_by"),
        facts: Object.fromEntries(
          facts.map((fact) => [fact, read(data, `fact-${fact}`)]).filter(([, said]) => said),
        ),
      },
    });
    setRoute(answer.route);
  });
  // Naming the sender takes the list of people.
  if (!people.data) return null;

  return (
    <form className="panel flex flex-col gap-3 p-4" onSubmit={onSubmit}>
      <h2 className="text-base font-bold">{t("pipelines.test")}</h2>
      <p className="text-muted">{t("pipelines.testNote")}</p>
      <Select label={t("pipelines.sentBy")} name="requested_by">
        {people.data.data.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </Select>
      {facts.map((fact) => (
        <Field key={fact} label={fact} name={`fact-${fact}`} required={false} />
      ))}
      <SubmitButton busy={busy}>{t("pipelines.testRun")}</SubmitButton>
      <Problem error={error} />
      <div aria-live="polite">
        {route === null && <p className="font-semibold text-warning">{t("pipelines.noRoute")}</p>}
        {route && (
          <div className="rounded-[10px] border border-success p-3">
            <strong>
              {route.name}, {t("pipelines.version", { number: route.version })}
            </strong>
            <ol className="list-decimal ps-5">
              {route.steps.map((one, index) => (
                <li key={index}>
                  {one.name}:{" "}
                  {one.approvers.map((who) => who.name).join(", ") || t("pipelines.noOne")}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </form>
  );
}
