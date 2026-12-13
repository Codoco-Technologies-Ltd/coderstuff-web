import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import bn from "./bn.json";
import en from "./en.json";

export const languages = { en: "English", bn: "বাংলা" } as const;
const KEY = "cs-language";

function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

// Keeps screen readers and right-to-left layout in step with the chosen language.
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  document.documentElement.dir = i18n.dir(language);
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Not remembered for next time.
  }
});

const saved = stored();
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, bn: { translation: bn } },
  lng: saved && saved in languages ? saved : "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React escapes
});

export default i18n;
