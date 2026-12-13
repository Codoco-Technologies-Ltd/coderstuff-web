import { useTranslation } from "react-i18next";
import { Icon } from "../components/icons";
import { languages } from "../i18n";
import { toggleTheme } from "./theme";

/** Language and light or dark: available signed in or not. */
export function Tools() {
  const { t, i18n } = useTranslation();
  return (
    <>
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
    </>
  );
}
