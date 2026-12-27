/** Layer 1: Executable Hungarian language support specification. */
import { afterEach, beforeEach, describe, it } from "vitest";
import { LanguagePreferenceReactDriver } from "./driver/LanguagePreferenceReactDriver";
import { LanguagePreferenceDsl } from "./prototype/LanguagePreferenceDsl";

describe("Hungarian language support", () => {
  let driver: LanguagePreferenceReactDriver;
  let language: LanguagePreferenceDsl;

  beforeEach(() => {
    driver = new LanguagePreferenceReactDriver();
    language = new LanguagePreferenceDsl(driver);
  });
  afterEach(() => driver.cleanup());

  it("uses the saved device choice before the device language, then falls back to English", async () => {
    await language.startsWith({ deviceLanguage: "hu-HU" });
    await language.expectsLanguage("hu");
    await language.startsWith({
      deviceLanguage: "hu-HU",
      savedDevicePreference: "en",
    });
    await language.expectsLanguage("en");
    await language.startsWith({ deviceLanguage: "de-DE" });
    await language.expectsLanguage("en");
  });

  it("lets a signed-out Family Member choose Hungarian and remembers the choice on this device", async () => {
    await language.startsWith({ deviceLanguage: "en-GB" });
    await language.expectsLanguage("en");
    await language.chooses("hu");
    await language.expectsLanguage("hu");
    await language.expectsChoiceRemembered("hu");
  });

  it("uses the signed-in user's language and syncs a later choice to the profile", async () => {
    await language.startsWith({
      deviceLanguage: "en-GB",
      savedDevicePreference: "en",
      signedIn: true,
      signedInProfilePreference: "hu",
    });
    await language.expectsLanguage("hu");
    await language.chooses("en");
    await language.expectsLanguage("en");
    await language.expectsChoiceRemembered("en");
    await language.expectsSignedInPreference("en");
  });

  it("saves the current device choice when a signed-in profile has no language yet", async () => {
    await language.startsWith({
      deviceLanguage: "en-GB",
      savedDevicePreference: "hu",
      signedIn: true,
    });
    await language.expectsLanguage("hu");
    await language.expectsSignedInPreference("hu");
  });

  it("formats dates and counts according to each supported language", async () => {
    await language.startsWith({ deviceLanguage: "en-GB" });
    await language.expectsLocalizedFormatting();
  });

  it("provides Hungarian messages for the complete interface catalog, including errors and accessibility labels", async () => {
    await language.startsWith({ deviceLanguage: "hu-HU" });
    await language.expectsCompleteHungarianCatalog();
    await language.expectsLanguageControlInHungarian();
  });

  it("keeps a Family Member's entered name unchanged when changing languages", async () => {
    await language.startsWith({ deviceLanguage: "en-GB" });
    await language.entersDisplayName("Éva Kovács");
    await language.chooses("hu");
    await language.expectsDisplayNameUnchanged("Éva Kovács");
  });
});
