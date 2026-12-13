import { ApiError, type RequestOptions } from "@codoco-technologies-ltd/shared-ts";
import {
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { call, useSession } from "../auth/session";
import { Loading, StateView } from "../components/StateView";

export interface Page<T> {
  data: T[];
  current_page: number;
  last_page: number;
  from: number | null;
  to: number | null;
  total: number;
}

export interface Role {
  id: string;
  key: string | null;
  name: string;
  is_system: boolean;
  permissions: { permission: string; scope: string }[];
}

export interface Permission {
  key: string;
  module: string;
  description: string;
  sensitive: boolean;
}

export interface Person {
  id: string;
  account_id: string;
  name: string;
  status: "active" | "suspended" | "removed";
  sign_in: string | null;
  is_owner: boolean;
  roles: { id: string; name: string }[];
}

/** Reads from the API again whenever the path or query changes; old rows stay while the new ones arrive. */
export function useLoad<T>(path: string | null, query?: RequestOptions["query"]) {
  const key = path && `${path} ${JSON.stringify(query ?? {})}`;
  const [state, setState] = useState<{ key?: string | null; data?: T; error?: unknown }>({});
  const [again, setAgain] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let live = true;
    call<T>("get", path, { query }).then(
      (data) => live && setState({ key, data }),
      (error: unknown) => live && setState({ key, error }),
    );
    return () => {
      live = false;
    };
    // `key` stands for the path and the query.
  }, [key, again]);

  return {
    data: state.data,
    error: state.key === key ? state.error : undefined,
    reload: () => setAgain((count) => count + 1),
  };
}

/** Loading, refused and failed look the same everywhere. */
export function Loaded<T>({
  load,
  children,
}: {
  load: ReturnType<typeof useLoad<T>>;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (load.error) {
    const status = load.error instanceof ApiError ? load.error.status : 0;
    if (status === 403) return <StateView state="forbidden" />;
    if (status === 404) return <StateView state="notFound" />;
    return (
      <StateView
        state="error"
        action={
          <button className="btn btn-primary" onClick={load.reload}>
            {t("actions.retry")}
          </button>
        }
      />
    );
  }
  return load.data === undefined ? <Loading /> : <>{children(load.data)}</>;
}

/** Whether the signed-in person holds this company-wide. Only hides what would be refused: the server checks. */
export function useMay(): (permission: string) => boolean {
  const { me } = useSession();
  return (permission) => me?.permissions.includes(permission) ?? false;
}

/** Filters live in the address, so going back keeps them. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  return {
    get: (name: string) => params.get(name) ?? "",
    set: (name: string, next: string) =>
      setParams(
        (current) => {
          if (next) current.set(name, next);
          else current.delete(name);
          if (name !== "page") current.delete("page");
          return current;
        },
        { replace: true },
      ),
  };
}

/**
 * A typed filter keeps its own value and copies it to the address: a value fed back from the address arrives a moment
 * late, which would throw the cursor to the end.
 */
export function FilterInput({
  name,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { name: string }) {
  const filters = useFilters();
  const value = filters.get(name);
  const box = useRef<HTMLInputElement>(null);
  // Cleared from elsewhere, such as "Clear filters".
  useEffect(() => {
    if (!value && box.current && box.current !== document.activeElement) box.current.value = "";
  }, [value]);

  return (
    <input
      ref={box}
      className="field font-normal"
      defaultValue={value}
      onChange={(event) => filters.set(name, event.target.value)}
      {...input}
    />
  );
}

export function Pager({ page, onPage }: { page: Page<unknown>; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-muted">
        {t("list.range", { from: page.from ?? 0, to: page.to ?? 0, total: page.total })}
      </span>
      <span className="flex gap-2">
        <button
          className="btn"
          disabled={page.current_page <= 1}
          onClick={() => onPage(page.current_page - 1)}
        >
          {t("list.previous")}
        </button>
        <button
          className="btn"
          disabled={page.current_page >= page.last_page}
          onClick={() => onPage(page.current_page + 1)}
        >
          {t("list.next")}
        </button>
      </span>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-2">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
}

export function Select({
  label,
  children,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-1.5 font-semibold">
      {label}
      <select className="field font-normal" {...select}>
        {children}
      </select>
    </label>
  );
}

export function useTime() {
  const { i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const moment = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return {
    date: (value: string) => date.format(new Date(value)),
    moment: (value: string) => moment.format(new Date(value)),
  };
}

/** The permission's own words, in the reader's language when we have them. */
export function usePermissionName() {
  const { t } = useTranslation();
  return (permission: Pick<Permission, "key" | "description">) =>
    t(`perm.${permission.key.replaceAll(".", "_")}`, { defaultValue: permission.description });
}
