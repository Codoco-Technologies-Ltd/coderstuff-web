import { useState } from "react";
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
  useMay,
  useTime,
  type Page,
  type Person,
} from "./shared";

interface Entry {
  id: number;
  at: string;
  actor: { type: string; id: string | null; name: string | null };
  action: string;
  target: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
}

type Log = Page<Entry> & { names: Record<string, string> };

/** A day in the reader's own time zone, as the moment it starts. */
const startOf = (day: string, plus = 0) => {
  if (!day) return undefined;
  const date = new Date(`${day}T00:00:00`);
  date.setDate(date.getDate() + plus);
  return date.toISOString();
};

/** A stored value in words: ids as names, codes and times as the reader would write them. */
function useWords(names: Record<string, string>) {
  const { t } = useTranslation();
  const time = useTime();
  const permission = (key: string) => t(`perm.${key.replaceAll(".", "_")}`, { defaultValue: key });

  return function words(found: unknown): string {
    if (found === null || found === undefined || found === "") return "—";
    if (Array.isArray(found)) return found.length ? found.map(words).join(", ") : "—";
    if (typeof found === "object") {
      const row = found as Record<string, unknown>;
      if (typeof row.permission === "string") {
        return `${permission(row.permission)} (${t(`scope.${String(row.scope)}`)})`;
      }
      return Object.entries(row)
        .map(([key, each]) => `${key}: ${words(each)}`)
        .join("; ");
    }
    const text = String(found);
    // Some columns keep their list as text.
    if (text.startsWith("[")) {
      try {
        return words(JSON.parse(text));
      } catch {
        return text;
      }
    }
    if (/^\d{4}-\d\d-\d\d[T ]\d\d:/.test(text)) return time.moment(text);
    if (/^[a-z_]+\.[a-z_]+\.[a-z_]+$/.test(text)) return permission(text);
    return names[text] ?? text;
  };
}

export function AuditPage() {
  const { t } = useTranslation();
  const may = useMay();
  const time = useTime();
  const filters = useFilters();
  const signIns = filters.get("log") === "sign_ins";
  const log = useLoad<Log>("/audit", {
    log: signIns ? "sign_ins" : undefined,
    actor: filters.get("actor") || undefined,
    action: signIns ? undefined : filters.get("action") || undefined,
    from: startOf(filters.get("from")),
    until: startOf(filters.get("to"), 1),
    page: filters.get("page") || undefined,
  });

  return (
    <>
      <h1 className="text-xl font-bold">{t("audit.title")}</h1>
      <div className="flex gap-2" role="group" aria-label={t("audit.which")}>
        {(["changes", "sign_ins"] as const).map((each) => (
          <button
            key={each}
            className="btn aria-pressed:outline-2 aria-pressed:outline-accent"
            aria-pressed={signIns === (each === "sign_ins")}
            onClick={() => filters.set("log", each === "changes" ? "" : each)}
          >
            {t(`audit.${each}`)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {may("core.assignment.view") && (
          <PersonFilter
            picked={!!filters.get("actor")}
            onPick={(account) => filters.set("actor", account)}
          />
        )}
        {!signIns && (
          <Select
            label={t("audit.what")}
            value={filters.get("action")}
            onChange={(event) => filters.set("action", event.target.value)}
          >
            <option value="">{t("audit.everything")}</option>
            {(
              [
                "role",
                "assignment",
                "delegation",
                "company",
                "branch",
                "department",
                "settings",
                "file",
                "form",
                "pipeline",
                "approval",
              ] as const
            ).map((kind) => (
              <option key={kind} value={kind}>
                {t(`audit.kind_${kind}`)}
              </option>
            ))}
          </Select>
        )}
        {(["from", "to"] as const).map((each) => (
          <label key={each} className="flex flex-col gap-1.5 font-semibold">
            {t(`audit.${each}`)}
            <FilterInput name={each} type="date" />
          </label>
        ))}
        {["actor", "action", "from", "to"].some((name) => filters.get(name)) && (
          <Link to={signIns ? "/audit?log=sign_ins" : "/audit"} className="btn self-end">
            {t("list.clear")}
          </Link>
        )}
      </div>
      <Loaded load={log}>
        {(page) => (
          <section className="panel flex flex-col gap-3 p-4">
            {page.data.length === 0 ? (
              <Empty title={t("audit.none")} />
            ) : (
              <table className="cards">
                <thead>
                  <tr>
                    <th>{t("audit.when")}</th>
                    <th>{t("audit.who")}</th>
                    <th>{t("audit.what")}</th>
                    <th>{t("audit.details")}</th>
                  </tr>
                </thead>
                <tbody>
                  {page.data.map((entry) => (
                    <tr key={entry.id}>
                      <td data-label={t("audit.when")}>{time.moment(entry.at)}</td>
                      <td data-label={t("audit.who")}>
                        {entry.actor.name ?? t(entry.actor.id ? "audit.unknown" : "audit.system")}
                        {entry.ip && <div className="text-muted">{entry.ip}</div>}
                      </td>
                      <td data-label={t("audit.what")}>
                        {t(`audit.action_${entry.action.replaceAll(".", "_")}`, {
                          defaultValue: entry.action,
                        })}
                      </td>
                      <td data-label={t("audit.details")}>
                        <Details entry={entry} names={page.names} />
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

function Details({ entry, names }: { entry: Entry; names: Record<string, string> }) {
  const { t } = useTranslation();
  const words = useWords(names);
  const sides = (["before", "after"] as const).filter((side) => entry[side]);
  if (sides.length === 0) return <span className="text-muted">—</span>;

  return (
    <details>
      <summary className="link cursor-pointer">{t("audit.changed")}</summary>
      {sides.map((side) => (
        <div key={side} className="mt-2 rounded-[10px] bg-ground p-2 break-words">
          <p className="font-semibold">{t(`audit.${side}`)}</p>
          {Object.entries(entry[side]!).map(([key, found]) => (
            <p key={key}>
              {t(`audit.field_${key}`, { defaultValue: key })}: {words(found)}
            </p>
          ))}
        </div>
      ))}
    </details>
  );
}

/** Type a name; choosing one of the matches shows only what that person did. */
function PersonFilter({ picked, onPick }: { picked: boolean; onPick: (account: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const found = useLoad<Page<Person>>(text ? "/users" : null, { search: text, status: "all" });
  // Cleared from elsewhere. After a reload the name is not known, only that someone is chosen.
  const [was, setWas] = useState(picked);
  if (was !== picked) {
    setWas(picked);
    if (!picked) setText("");
  }
  const label = (person: Person) => `${person.name} (${person.sign_in ?? "—"})`;

  return (
    <label className="flex flex-col gap-1.5 font-semibold">
      {t("audit.person")}
      <input
        className="field font-normal"
        list="audit-people"
        placeholder={t(picked ? "audit.onePerson" : "audit.anyone")}
        value={text}
        onChange={(event) => {
          const typed = event.target.value;
          const match = found.data?.data.find((person) => label(person) === typed);
          // A match searches for nobody new; anything else is a fresh search.
          setText(match ? match.name : typed);
          if (match) onPick(match.account_id);
          else if (!typed) onPick("");
        }}
      />
      <datalist id="audit-people">
        {found.data?.data.map((person) => (
          <option key={person.id} value={label(person)} />
        ))}
      </datalist>
    </label>
  );
}
