/** Layer 3: Language preference driver protocol. */
export type SupportedLanguage = "en" | "hu";
export interface LanguagePreferenceObservation {
  language: SupportedLanguage;
  documentLanguage: string;
  devicePreference: string | null;
  profilePreference: SupportedLanguage | undefined;
  profileUpdates: SupportedLanguage[];
  hungarianDate: string;
  englishDate: string;
  hungarianCount: string;
  englishCount: string;
}
export interface LanguagePreferenceDriver {
  start(options: {
    deviceLanguage: string;
    savedDevicePreference?: SupportedLanguage;
    signedIn?: boolean;
    signedInProfilePreference?: SupportedLanguage;
  }): Promise<void>;
  choose(language: SupportedLanguage): Promise<void>;
  observe(): Promise<LanguagePreferenceObservation>;
  cleanup(): void;
}
