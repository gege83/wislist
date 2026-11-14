import type { AppLanguage } from "../i18n";

export function formatDate(
  value: string | Date,
  language: AppLanguage,
): string {
  return new Intl.DateTimeFormat(language === "hu" ? "hu-HU" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatNumber(value: number, language: AppLanguage): string {
  return new Intl.NumberFormat(language === "hu" ? "hu-HU" : "en-US").format(
    value,
  );
}
