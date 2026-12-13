import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useSearchParams } from "react-router";
import { Loading } from "../components/StateView";
import { Field, PasswordField, Problem, PublicPage, SubmitButton, useSubmit, value } from "./forms";
import { safeNext, useRestoredSession } from "./Gate";
import { secondStep, signIn } from "./session";

export function SignInPage() {
  const { t } = useTranslation();
  const session = useRestoredSession();
  const [search] = useSearchParams();
  const [challenge, setChallenge] = useState<string | null>(null);

  if (session.status === "signedIn") return <Navigate to={safeNext(search.get("next"))} replace />;
  if (session.status === "unknown") return <Loading />;

  return challenge ? (
    <CodeStep challenge={challenge} back={() => setChallenge(null)} />
  ) : (
    <PasswordStep ended={session.status === "anonymous" && session.ended} next={setChallenge} />
  );
}

function PasswordStep({ ended, next }: { ended: boolean; next: (challenge: string) => void }) {
  const { t } = useTranslation();
  const form = useSubmit(async (data) => {
    const challenge = await signIn(value(data, "identifier").trim(), value(data, "password"));
    if (challenge) next(challenge);
  });

  return (
    <PublicPage title={t("signIn.title")}>
      {ended && !form.error && (
        <p role="status" className="rounded-[10px] border border-control p-3">
          {t("signIn.ended")}
        </p>
      )}
      <Problem error={form.error} />
      <form className="flex flex-col gap-4" onSubmit={form.onSubmit}>
        <Field
          name="identifier"
          label={t("field.identifier")}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
        <PasswordField
          name="password"
          label={t("field.password")}
          autoComplete="current-password"
        />
        <SubmitButton busy={form.busy}>{t("signIn.submit")}</SubmitButton>
      </form>
      <Link to="/forgot-password" className="link">
        {t("signIn.forgot")}
      </Link>
    </PublicPage>
  );
}

function CodeStep({ challenge, back }: { challenge: string; back: () => void }) {
  const { t } = useTranslation();
  const [backup, setBackup] = useState(false);
  const form = useSubmit((data) => secondStep(challenge, value(data, "code").trim().toLowerCase()));

  return (
    <PublicPage title={t("code.title")}>
      <p className="text-muted">{t(backup ? "code.backupBody" : "code.body")}</p>
      <Problem error={form.error} />
      <form className="flex flex-col gap-4" onSubmit={form.onSubmit}>
        <Field
          key={String(backup)}
          name="code"
          label={t("field.code")}
          inputMode={backup ? "text" : "numeric"}
          autoComplete="one-time-code"
          autoCapitalize="none"
          autoFocus
          maxLength={20}
        />
        <SubmitButton busy={form.busy}>{t("code.submit")}</SubmitButton>
      </form>
      <button type="button" className="link self-start" onClick={() => setBackup(!backup)}>
        {t(backup ? "code.useApp" : "code.useBackup")}
      </button>
      <button type="button" className="link self-start" onClick={back}>
        {t("actions.backToSignIn")}
      </button>
    </PublicPage>
  );
}
