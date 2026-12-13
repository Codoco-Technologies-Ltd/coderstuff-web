import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { SignOutButton } from "../auth/SignOutButton";
import { call, useSession } from "../auth/session";

interface Company {
  id: string;
  name: string;
  host: string;
}

/** The other company's address, on the same protocol and port; a host that is not a plain name is not linked. */
function addressOf(host: string): string | null {
  if (!/^[a-z0-9.-]+$/i.test(host)) return null;
  const { protocol, port } = window.location;
  return `${protocol}//${host}${port && `:${port}`}/`;
}

export function AccountMenu() {
  const { t } = useTranslation();
  const { me } = useSession();
  const menu = useRef<HTMLDivElement>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const signedIn = me !== null && !me.mfa_setup_required;

  useEffect(() => {
    if (!signedIn) return;
    // Without the list there is simply nothing to switch to.
    call<{ data: Company[] }>("get", "/me/companies").then(
      (answer) => setCompanies(answer.data),
      () => setCompanies([]),
    );
  }, [signedIn]);

  if (!me) return null;
  const close = () => menu.current?.hidePopover?.();

  return (
    <>
      <button className="btn min-w-0" popoverTarget="account-menu">
        <span className="max-w-40 truncate">
          {me.company.name} · {me.account.name}
        </span>
        <span aria-hidden>▾</span>
      </button>
      <div
        ref={menu}
        id="account-menu"
        popover="auto"
        className="panel fixed start-auto end-4 top-16 m-0 w-72 flex-col gap-1 p-2 text-fg open:flex"
      >
        {companies.length > 1 && (
          <>
            <p className="px-3 text-muted">{t("account.companies")}</p>
            <ul className="flex flex-col gap-1 border-b border-line pb-2">
              {companies.map((company) => {
                const here = company.id === me.company.id;
                const address = addressOf(company.host);
                return (
                  <li key={company.id}>
                    <a
                      href={here || !address ? undefined : address}
                      aria-current={here || undefined}
                      className="flex min-h-11 flex-col justify-center rounded-[10px] px-3 aria-[current]:bg-raised"
                    >
                      <strong>
                        {here && "✓ "}
                        {company.name}
                      </strong>
                      <span className="text-muted">
                        {company.host}
                        {!here && ` · ${t("account.signInThere")}`}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <Link
          to="/account"
          onClick={close}
          className="flex min-h-11 items-center rounded-[10px] px-3"
        >
          {t("account.title")}
        </Link>
        <SignOutButton className="min-h-11 w-full rounded-[10px] px-3 text-start" />
      </div>
    </>
  );
}
