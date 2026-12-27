/** Layer 2: Language preference domain DSL. */
import { expect } from "vitest";
import type {
  LanguagePreferenceDriver,
  SupportedLanguage,
} from "./LanguagePreferenceDriver";

export class LanguagePreferenceDsl {
  constructor(private readonly driver: LanguagePreferenceDriver) {}
  async startsWith(
    options: Parameters<LanguagePreferenceDriver["start"]>[0],
  ): Promise<void> {
    await this.driver.start(options);
  }
  async chooses(language: SupportedLanguage): Promise<void> {
    await this.driver.choose(language);
  }
  async entersDisplayName(name: string): Promise<void> {
    await this.driver.enterDisplayName(name);
  }
  async expectsLanguage(language: SupportedLanguage): Promise<void> {
    const view = await this.driver.observe();
    expect(view.language).toBe(language);
    expect(view.documentLanguage).toBe(language);
  }
  async expectsChoiceRemembered(language: SupportedLanguage): Promise<void> {
    expect((await this.driver.observe()).devicePreference).toBe(language);
  }
  async expectsSignedInPreference(
    language: SupportedLanguage | undefined,
  ): Promise<void> {
    const view = await this.driver.observe();
    expect(view.profilePreference).toBe(language);
    if (language) expect(view.profileUpdates).toContain(language);
  }
  async expectsLocalizedFormatting(): Promise<void> {
    const view = await this.driver.observe();
    expect(view.hungarianDate).not.toBe(view.englishDate);
    expect(view.hungarianCount).not.toBe(view.englishCount);
    expect(view.selectedDate).toBe(view.englishDate);
    expect(view.selectedCount).toBe(view.englishCount);
    await this.driver.choose("hu");
    const hungarianView = await this.driver.observe();
    expect(hungarianView.selectedDate).toBe(hungarianView.hungarianDate);
    expect(hungarianView.selectedCount).toBe(hungarianView.hungarianCount);
  }
  async expectsCompleteHungarianCatalog(): Promise<void> {
    expect(
      (await this.driver.observe()).missingHungarianTranslationKeys,
    ).toEqual([]);
  }
  async expectsLanguageControlInHungarian(): Promise<void> {
    expect((await this.driver.observe()).languageControlLabel).toBe("Nyelv");
  }
  async expectsDisplayNameUnchanged(name: string): Promise<void> {
    expect((await this.driver.observe()).displayName).toBe(name);
  }
}
