import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet, useNavigation } from "react-router";
import { Icon } from "../components/icons";
import { Loading } from "../components/StateView";
import { languages } from "../i18n";
import { nav } from "./nav";
import { toggleTheme } from "./theme";

function Menu({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("nav.label")} className="flex flex-col gap-4">
      <p className="px-2 text-base font-bold">{t("app.name")}</p>
      {nav.map((group) => (
        <div key={group.title} className="flex flex-col gap-1 border-t border-line pt-3">
          <h2 className="px-2 pb-1 text-[0.65rem] tracking-widest text-muted uppercase">
            {t(`nav.${group.title}`)}
          </h2>
          {group.items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end
              onClick={onNavigate}
              className="flex min-h-9 items-center gap-3 rounded-[10px] px-2 text-muted aria-[current=page]:bg-raised aria-[current=page]:text-fg"
            >
              <Icon name={item.icon} />
              {t(`nav.${item.key}`)}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function Layout() {
  const { t, i18n } = useTranslation();
  const drawer = useRef<HTMLDialogElement>(null);
  const loading = useNavigation().state === "loading";

  return (
    <div className="grid min-h-screen md:grid-cols-[13rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="btn sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2"
      >
        {t("app.skip")}
      </a>
      <aside className="hidden border-e border-line p-3 md:block">
        <Menu />
      </aside>
      {/* A native modal dialog traps focus and closes on Escape. */}
      <dialog
        ref={drawer}
        aria-label={t("nav.label")}
        className="m-0 h-full max-h-none w-64 bg-surface p-3 text-fg backdrop:bg-black/60 ltr:mr-auto rtl:ml-auto"
      >
        <button className="btn mb-3" onClick={() => drawer.current?.close()}>
          <Icon name="close" />
          {t("nav.close")}
        </button>
        <Menu onNavigate={() => drawer.current?.close()} />
      </dialog>
      <div className="flex min-w-0 flex-col gap-4 p-4">
        <header className="flex items-center gap-2">
          <button
            className="btn md:hidden"
            aria-label={t("nav.open")}
            onClick={() => drawer.current?.showModal()}
          >
            <Icon name="menu" />
          </button>
          <div className="ms-auto flex items-center gap-2">
            <select
              aria-label={t("actions.language")}
              value={i18n.language}
              onChange={(event) => void i18n.changeLanguage(event.target.value)}
              className="btn border border-control"
            >
              {Object.entries(languages).map(([code, label]) => (
                <option key={code} value={code} lang={code}>
                  {label}
                </option>
              ))}
            </select>
            <button className="btn" aria-label={t("actions.theme")} onClick={toggleTheme}>
              <Icon name="theme" />
            </button>
          </div>
        </header>
        <main id="content" tabIndex={-1} className="flex flex-col gap-4">
          {loading ? <Loading /> : <Outlet />}
        </main>
      </div>
    </div>
  );
}
