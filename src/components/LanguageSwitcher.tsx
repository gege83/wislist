import { useTranslation } from "react-i18next";
import { normalizeLanguage } from "../i18n";
import { useLanguagePreference } from "../context/useLanguagePreference";

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const { setLanguage } = useLanguagePreference();
  const language = normalizeLanguage(i18n.resolvedLanguage ?? i18n.language);

  return (
    <label className="language-switcher">
      <span>{t("common.language")}</span>
      <select
        aria-label={t("common.language")}
        value={language}
        onChange={(event) => {
          void setLanguage(event.target.value === "hu" ? "hu" : "en").catch(
            (error) =>
              console.error("Failed to save the language preference:", error),
          );
        }}
      >
        <option value="en">English</option>
        <option value="hu">Magyar</option>
      </select>
    </label>
  );
}
