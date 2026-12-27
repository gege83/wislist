/** Layer 4: Concrete rendered React interface driver. */
import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  type RenderResult,
} from "@testing-library/react";
import { vi } from "vitest";
import {
  AuthContext,
  type AuthContextValue,
} from "../../../src/context/authContext";
import { LanguageProvider } from "../../../src/context/LanguageProvider";
import { AuthScreen } from "../../../src/components/AuthScreen";
import i18n, {
  getMissingHungarianTranslationKeys,
  LANGUAGE_STORAGE_KEY,
  resolveInitialLanguage,
} from "../../../src/i18n";
import { formatDate, formatNumber } from "../../../src/lib/locale";
import type {
  LanguagePreferenceDriver,
  LanguagePreferenceObservation,
  SupportedLanguage,
} from "../prototype/LanguagePreferenceDriver";

export class LanguagePreferenceReactDriver implements LanguagePreferenceDriver {
  private rendered: RenderResult | null = null;
  private profilePreference: SupportedLanguage | undefined;
  private profileUpdates: SupportedLanguage[] = [];
  private currentLanguage: SupportedLanguage = "en";

  async start(options: {
    deviceLanguage: string;
    savedDevicePreference?: SupportedLanguage;
    signedIn?: boolean;
    signedInProfilePreference?: SupportedLanguage;
  }): Promise<void> {
    this.rendered?.unmount();
    window.localStorage.clear();
    this.profilePreference = options.signedInProfilePreference;
    this.profileUpdates = [];
    if (options.savedDevicePreference)
      window.localStorage.setItem(
        LANGUAGE_STORAGE_KEY,
        options.savedDevicePreference,
      );
    this.currentLanguage =
      options.signedInProfilePreference ??
      resolveInitialLanguage(
        options.savedDevicePreference ?? null,
        options.deviceLanguage,
      );
    await i18n.changeLanguage(this.currentLanguage);

    const updateProfile = vi.fn(
      async (updates: Partial<{ language: SupportedLanguage }>) => {
        if (updates.language) {
          this.profilePreference = updates.language;
          this.profileUpdates.push(updates.language);
        }
      },
    );
    const value: AuthContextValue = {
      user: options.signedIn
        ? ({ uid: "alice" } as AuthContextValue["user"])
        : null,
      profile: options.signedIn
        ? {
            displayName: "Alice",
            email: "alice@example.com",
            normalizedEmail: "alice@example.com",
            createdAt: "2026-01-01T00:00:00.000Z",
            lastSelectedFamilyId: null,
            ...(options.signedInProfilePreference
              ? { language: options.signedInProfilePreference }
              : {}),
          }
        : null,
      loading: false,
      signInWithGoogle: vi.fn().mockResolvedValue(undefined),
      signInWithEmail: vi.fn().mockResolvedValue(undefined),
      signUpWithEmail: vi.fn().mockResolvedValue(undefined),
      signOut: vi.fn().mockResolvedValue(undefined),
      updateProfile,
      refreshProfile: vi.fn().mockResolvedValue(undefined),
    };
    this.rendered = render(
      React.createElement(
        AuthContext.Provider,
        { value },
        React.createElement(LanguageProvider, {
          children: React.createElement(AuthScreen),
        }),
      ),
    );
    await waitFor(() => {
      if (document.documentElement.lang !== this.currentLanguage)
        throw new Error("Language not initialized");
    });
  }

  async choose(language: SupportedLanguage): Promise<void> {
    const switcher = await screen.findByRole("combobox");
    fireEvent.change(switcher, { target: { value: language } });
    await waitFor(() => {
      if (document.documentElement.lang !== language)
        throw new Error("Language choice not applied");
    });
    this.currentLanguage = language;
  }

  async enterDisplayName(name: string): Promise<void> {
    fireEvent.click(
      await screen.findByRole("button", { name: /create account/i }),
    );
    fireEvent.change(await screen.findByLabelText(/display name/i), {
      target: { value: name },
    });
  }

  async observe(): Promise<LanguagePreferenceObservation> {
    const date = new Date("2026-11-14T12:00:00.000Z");
    return {
      language: this.currentLanguage,
      documentLanguage: document.documentElement.lang,
      devicePreference: window.localStorage.getItem(LANGUAGE_STORAGE_KEY),
      profilePreference: this.profilePreference,
      profileUpdates: [...this.profileUpdates],
      hungarianDate: formatDate(date, "hu"),
      englishDate: formatDate(date, "en"),
      hungarianCount: formatNumber(12345, "hu"),
      englishCount: formatNumber(12345, "en"),
      selectedDate: formatDate(date, this.currentLanguage),
      selectedCount: formatNumber(12345, this.currentLanguage),
      missingHungarianTranslationKeys: getMissingHungarianTranslationKeys(),
      displayName:
        this.rendered?.container.querySelector<HTMLInputElement>("#displayName")
          ?.value ?? null,
      languageControlLabel:
        this.rendered?.container.querySelector(".language-switcher span")
          ?.textContent ?? "",
    };
  }

  cleanup(): void {
    this.rendered?.unmount();
    this.rendered = null;
    window.localStorage.clear();
  }
}
