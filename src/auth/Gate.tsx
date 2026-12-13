import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router";
import { Loading, StateView } from "../components/StateView";
import { restore, useSession } from "./session";

/** Only a path inside this app: never another site, however it is written. */
export function safeNext(next: string | null): string {
  return next && /^\/(?!\/)/.test(next) && !/[\\\t\r\n]/.test(next) ? next : "/";
}

/** The session, asked for on first use. */
export function useRestoredSession() {
  const session = useSession();
  useEffect(() => {
    if (session.status === "unknown") void restore();
  }, [session.status]);
  return session;
}

/** Shows its content to signed-in people only. `setup` is the one page open to an owner who still needs a second step. */
export function RequireSession({ children, setup }: { children: ReactNode; setup?: boolean }) {
  const { t } = useTranslation();
  const session = useRestoredSession();
  const location = useLocation();

  if (session.status === "unknown") return <Loading />;
  if (session.status === "offline") {
    return (
      <StateView
        state="error"
        action={
          <button className="btn btn-primary" onClick={() => void restore()}>
            {t("actions.retry")}
          </button>
        }
      />
    );
  }
  if (session.status === "anonymous") {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/sign-in?next=${next}`} replace />;
  }
  if (session.me?.mfa_setup_required && !setup) return <Navigate to="/setup-mfa" replace />;
  return children;
}
