import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useAuth } from "./authContext";
import i18n, { LANGUAGE_STORAGE_KEY, normalizeLanguage } from "../i18n";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading, updateProfile } = useAuth();
  const initializedUser = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (loading) return;
    if (!user) {
      initializedUser.current = null;
      return;
    }
    if (!profile || initializedUser.current === user.uid) return;

    initializedUser.current = user.uid;
    const deviceLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    const language = profile.language
      ? normalizeLanguage(profile.language)
      : deviceLanguage === "en" || deviceLanguage === "hu"
        ? deviceLanguage
        : normalizeLanguage(i18n.resolvedLanguage ?? i18n.language);
    void i18n.changeLanguage(language);
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);

    if (!profile.language) {
      void updateProfile({ language }).catch((error) => {
        console.error("Failed to save the language preference:", error);
      });
    }
  }, [loading, profile, updateProfile, user]);

  useEffect(() => {
    const updateDocumentLanguage = (language: string) => {
      document.documentElement.lang = normalizeLanguage(language);
      document.title = i18n.t("app.pageTitle");
    };
    updateDocumentLanguage(i18n.resolvedLanguage ?? i18n.language);
    i18n.on("languageChanged", updateDocumentLanguage);
    return () => {
      i18n.off("languageChanged", updateDocumentLanguage);
    };
  }, []);

  return <>{children}</>;
}
