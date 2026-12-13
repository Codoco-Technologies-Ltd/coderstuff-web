import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { renderSVG } from "uqr";
import { Field, PasswordField, Problem, PublicPage, SubmitButton, useSubmit, value } from "./forms";
import { SignOutButton } from "./SignOutButton";
import { call, loadMe, useSession } from "./session";

interface Setup {
  secret: string;
  otpauth_url: string;
}

export function SetupMfaPage() {
  const { t } = useTranslation();
  const session = useSession();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const start = useSubmit(async (data) => {
    setSetup(await call<Setup>("post", "/me/mfa", { body: { password: value(data, "password") } }));
  });
  const confirm = useSubmit(async (data) => {
    const body = { code: value(data, "code").trim() };
    setCodes(
      (await call<{ recovery_codes: string[] }>("post", "/me/mfa/confirm", { body }))
        .recovery_codes,
    );
  });

  // The person is reloaded only after the codes are saved, so they are not lost to a redirect.
  if (codes) return <BackupCodes codes={codes} />;
  if (session.me?.mfa_enabled) return <Navigate to="/account" replace />;

  return (
    <PublicPage title={t("mfa.title")}>
      <p className="text-muted">{t(session.me?.is_owner ? "mfa.ownerBody" : "mfa.body")}</p>
      {setup ? (
        <>
          <img
            className="size-44 self-center rounded-[10px] bg-white p-1"
            src={`data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(setup.otpauth_url))}`}
            alt={t("mfa.qr")}
          />
          <p className="text-muted">
            {t("mfa.key")}{" "}
            <strong className="break-all text-fg">
              {setup.secret.replace(/.{4}(?=.)/g, "$& ")}
            </strong>
          </p>
          <Problem error={confirm.error} />
          <form className="flex flex-col gap-4" onSubmit={confirm.onSubmit}>
            <Field
              name="code"
              label={t("mfa.code")}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
            />
            <SubmitButton busy={confirm.busy}>{t("mfa.turnOn")}</SubmitButton>
          </form>
        </>
      ) : (
        <>
          <Problem error={start.error} />
          <form className="flex flex-col gap-4" onSubmit={start.onSubmit}>
            <PasswordField
              name="password"
              label={t("field.yourPassword")}
              autoComplete="current-password"
            />
            <SubmitButton busy={start.busy}>{t("mfa.start")}</SubmitButton>
          </form>
        </>
      )}
      <SignOutButton className="link self-start" />
    </PublicPage>
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const form = useSubmit(async () => {
    await loadMe();
    await navigate("/");
  });
  const text = codes.join("\n");

  return (
    <PublicPage title={t("codes.title")}>
      <p className="rounded-[10px] border border-control p-3">{t("codes.body")}</p>
      <ul className="grid grid-cols-2 gap-1.5 rounded-[10px] bg-ground p-3" dir="ltr">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn"
          onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true))}
        >
          {t(copied ? "codes.copied" : "codes.copy")}
        </button>
        <a
          className="btn"
          download="backup-codes.txt"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
        >
          {t("codes.download")}
        </a>
      </div>
      <Problem error={form.error} />
      <form className="flex flex-col gap-4" onSubmit={form.onSubmit}>
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className="size-5"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
          />
          {t("codes.saved")}
        </label>
        <button className="btn btn-primary" disabled={!saved || form.busy}>
          {t("codes.continue")}
        </button>
      </form>
    </PublicPage>
  );
}
