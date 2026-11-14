import { useCallback } from "react";
import { useAuth } from "./authContext";
import i18n, { LANGUAGE_STORAGE_KEY, type AppLanguage } from "../i18n";

export function useLanguagePreference() {
  const { user, updateProfile } = useAuth();
  const setLanguage = useCallback(
    async (language: AppLanguage) => {
      await i18n.changeLanguage(language);
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      if (user) await updateProfile({ language });
    },
    [updateProfile, user],
  );
  return { setLanguage };
}
