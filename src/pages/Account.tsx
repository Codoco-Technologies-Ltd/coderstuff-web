import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Field, PasswordField, Problem, SubmitButton, useSubmit, value } from "../auth/forms";
import { call, loadMe, useSession, type Me } from "../auth/session";
import { Loading } from "../components/StateView";

export function AccountPage() {
  const { t } = useTranslation();
  const { me } = useSession();
  if (!me) return null;

  return (
    <>
      <h1 className="text-xl font-bold">{t("account.title")}</h1>
      <Profile me={me} />
      <Password />
      <TwoStep me={me} />
      <Devices />
    </>
  );
}

function Profile({ me }: { me: Me }) {
  const { t } = useTranslation();
  const rows = [
    ["field.name", me.account.name],
    ["field.email", me.account.email],
    ["field.phone", me.account.phone],
  ] as const;
  return (
    <section className="panel flex flex-col gap-3 p-6">
      <h2 className="text-base font-bold">{t("profile.title")}</h2>
      <dl className="flex flex-col gap-2">
        {rows.map(([label, text]) => (
          <div key={label}>
            <dt className="text-muted">{t(label)}</dt>
            <dd className="font-semibold break-all">{text ?? t("profile.none")}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted">{t("profile.readOnly")}</p>
    </section>
  );
}

function Password() {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  const form = useSubmit(async (data, element) => {
    setDone(false);
    const body = { current_password: value(data, "current"), password: value(data, "new") };
    await call("post", "/auth/password/change", { body });
    element.reset();
    setDone(true);
  });
  return (
    <section className="panel flex flex-col gap-4 p-6">
      <h2 className="text-base font-bold">{t("password.title")}</h2>
      {done && <p role="status">{t("password.done")}</p>}
      <Problem error={form.error} />
      <form className="flex max-w-sm flex-col gap-4" onSubmit={form.onSubmit}>
        <PasswordField
          name="current"
          label={t("password.current")}
          autoComplete="current-password"
        />
        <PasswordField
          name="new"
          label={t("field.newPassword")}
          hint={t("field.passwordRule")}
          autoComplete="new-password"
        />
        <SubmitButton busy={form.busy}>{t("password.submit")}</SubmitButton>
      </form>
      <p className="text-muted">{t("password.note")}</p>
    </section>
  );
}

function TwoStep({ me }: { me: Me }) {
  const { t } = useTranslation();
  const off = useSubmit(async (data) => {
    await call("delete", "/me/mfa", { body: { password: value(data, "password") } });
    await loadMe();
  });
  return (
    <section className="panel flex flex-col gap-4 p-6">
      <h2 className="text-base font-bold">{t("twoStep.title")}</h2>
      <p>{t(me.mfa_enabled ? "twoStep.on" : "twoStep.off")}</p>
      {me.mfa_enabled ? (
        <form className="flex max-w-sm flex-col gap-4" onSubmit={off.onSubmit}>
          {me.is_owner && <p className="text-muted">{t("twoStep.ownerWarning")}</p>}
          <Problem error={off.error} />
          <Field
            name="password"
            type="password"
            label={t("field.yourPassword")}
            autoComplete="current-password"
          />
          <button className="btn text-danger" disabled={off.busy}>
            {t("twoStep.turnOff")}
          </button>
        </form>
      ) : (
        <Link to="/setup-mfa" className="btn btn-primary self-start">
          {t("twoStep.setUp")}
        </Link>
      )}
    </section>
  );
}

interface Device {
  id: string;
  user_agent: string | null;
  ip: string | null;
  last_seen_at: string;
  current: boolean;
}

/** "Chrome · Windows" from a user agent; good enough to tell your own devices apart. */
function deviceName(agent: string): string {
  const find = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(agent))?.[1];
  const browser = find([
    [/Edg/, "Edge"],
    [/OPR/, "Opera"],
    [/Firefox/, "Firefox"],
    [/Chrome/, "Chrome"],
    [/Safari/, "Safari"],
  ]);
  const system = find([
    [/Windows/, "Windows"],
    [/Android/, "Android"],
    [/iPhone|iPad/, "iOS"],
    [/Mac OS/, "macOS"],
    [/Linux/, "Linux"],
  ]);
  return [browser, system].filter(Boolean).join(" · ");
}

function ago(time: string, language: string): string {
  const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  const minutes = Math.round((Date.parse(time) - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  return Math.abs(hours) < 24
    ? format.format(hours, "hour")
    : format.format(Math.round(hours / 24), "day");
}

function Devices() {
  const { t, i18n } = useTranslation();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDevices((await call<{ data: Device[] }>("get", "/me/sessions")).data);
    } catch (thrown) {
      setError(thrown);
    }
  }, []);
  useEffect(() => void load(), [load]);

  async function end(path: string, question: string) {
    if (!window.confirm(question)) return;
    try {
      await call("delete", path);
      await load();
    } catch (thrown) {
      setError(thrown);
    }
  }

  return (
    <section className="panel flex flex-col gap-3 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">{t("devices.title")}</h2>
        {devices && devices.length > 1 && (
          <button
            className="btn text-danger"
            onClick={() => void end("/me/sessions", t("devices.confirmOthers"))}
          >
            {t("devices.endOthers")}
          </button>
        )}
      </div>
      <Problem error={error} />
      {error !== null && (
        <button className="btn self-start" onClick={() => void load()}>
          {t("actions.retry")}
        </button>
      )}
      {devices === null && error === null && <Loading />}
      <ul className="flex flex-col">
        {devices?.map((device) => (
          <li
            key={device.id}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3"
          >
            <div>
              <strong>{deviceName(device.user_agent ?? "") || t("devices.unknown")}</strong>{" "}
              {device.current && <span className="font-semibold">✓ {t("devices.current")}</span>}
              <p className="text-muted">
                {device.ip} · {ago(device.last_seen_at, i18n.language)}
              </p>
            </div>
            {!device.current && (
              <button
                className="btn text-danger"
                onClick={() => void end(`/me/sessions/${device.id}`, t("devices.confirm"))}
              >
                {t("devices.end")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {devices?.length === 1 && <p className="text-muted">{t("devices.onlyThis")}</p>}
    </section>
  );
}
