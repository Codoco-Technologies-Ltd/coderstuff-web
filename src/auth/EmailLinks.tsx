import { ApiError, createApiClient } from "@codoco-technologies-ltd/shared-ts";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Field, PasswordField, Problem, PublicPage, SubmitButton, useSubmit, value } from "./forms";

// These pages act for whoever holds the emailed link, so no session is sent.
const api = createApiClient({ baseUrl: "/v1" });

/** The token from the link, taken out of the address bar so it is not left in history or copied along. */
function useLinkToken(): string | null {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token"));
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (hash) window.history.replaceState(window.history.state, "", pathname + search);
  }, []);
  return token;
}

const deadLink = (error: unknown) => error instanceof ApiError && error.code === "invalid_link";

function BackToSignIn() {
  const { t } = useTranslation();
  return (
    <Link to="/sign-in" className="link">
      {t("actions.backToSignIn")}
    </Link>
  );
}

function DeadLink() {
  const { t } = useTranslation();
  return (
    <PublicPage title={t("link.title")}>
      <p className="text-muted">{t("link.body")}</p>
      <Link to="/forgot-password" className="btn btn-primary">
        {t("link.again")}
      </Link>
      <BackToSignIn />
    </PublicPage>
  );
}

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const form = useSubmit(async (data) => {
    await api.post("/auth/password/forgot", { body: { identifier: value(data, "email").trim() } });
    setSent(true);
  });

  return (
    <PublicPage title={t("forgot.title")}>
      {sent ? (
        <p role="status">{t("forgot.sent")}</p>
      ) : (
        <>
          <Problem error={form.error} />
          <form className="flex flex-col gap-4" onSubmit={form.onSubmit}>
            <Field name="email" type="email" label={t("field.email")} autoComplete="email" />
            <SubmitButton busy={form.busy}>{t("forgot.submit")}</SubmitButton>
          </form>
          <p className="text-muted">{t("forgot.noEmail")}</p>
        </>
      )}
      <BackToSignIn />
    </PublicPage>
  );
}

function ChoosePasswordPage({ kind }: { kind: "reset" | "invitation" }) {
  const { t } = useTranslation();
  const token = useLinkToken();
  const [done, setDone] = useState(false);
  const form = useSubmit(async (data) => {
    const path = kind === "reset" ? "/auth/password/reset" : "/invitations/accept";
    await api.post(path, { body: { token, password: value(data, "password") } });
    setDone(true);
  });

  if (!token || deadLink(form.error)) return <DeadLink />;

  return (
    <PublicPage title={t(`${kind}.title`)}>
      {done ? (
        <>
          <p role="status">{t(`${kind}.done`)}</p>
          <Link to="/sign-in" className="btn btn-primary">
            {t("signIn.title")}
          </Link>
        </>
      ) : (
        <>
          {kind === "invitation" && <p className="text-muted">{t("invitation.body")}</p>}
          <Problem error={form.error} />
          <form className="flex flex-col gap-4" onSubmit={form.onSubmit}>
            <PasswordField
              name="password"
              label={t(kind === "reset" ? "field.newPassword" : "field.password")}
              hint={t("field.passwordRule")}
              autoComplete={kind === "reset" ? "new-password" : "current-password"}
            />
            <SubmitButton busy={form.busy}>{t(`${kind}.submit`)}</SubmitButton>
          </form>
        </>
      )}
    </PublicPage>
  );
}

export const ResetPasswordPage = () => <ChoosePasswordPage kind="reset" />;
export const InvitationPage = () => <ChoosePasswordPage kind="invitation" />;
