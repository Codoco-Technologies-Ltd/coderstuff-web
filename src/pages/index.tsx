import { useTranslation } from "react-i18next";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { StateView } from "../components/StateView";

function HomeLink() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="btn btn-primary">
      {t("actions.home")}
    </Link>
  );
}

/** Stands in for a section until its own task builds it. */
export const SectionPage = () => <StateView state="empty" />;

export const NotFoundPage = () => <StateView state="notFound" action={<HomeLink />} />;

export function ErrorPage() {
  const { t } = useTranslation();
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 403) {
    return <StateView state="forbidden" action={<HomeLink />} />;
  }
  return (
    <StateView
      state="error"
      action={
        <button className="btn btn-primary" onClick={() => location.reload()}>
          {t("actions.retry")}
        </button>
      }
    />
  );
}
