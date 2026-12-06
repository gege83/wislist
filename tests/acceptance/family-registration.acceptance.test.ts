/** Layer 1: Executable Family Registration specification. */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { FamilyRegistrationSubcutaneousDriver } from "./driver/FamilyRegistrationSubcutaneousDriver";
import { FamilyRegistrationDsl } from "./prototype/FamilyRegistrationDsl";

describe("Family Registration", () => {
  const driver = new FamilyRegistrationSubcutaneousDriver();
  const familyRegistration = new FamilyRegistrationDsl(driver);

  beforeAll(async () => {
    await driver.init();
  });
  afterAll(async () => {
    await driver.cleanup();
  });
  beforeEach(async () => {
    await driver.reset();
  });

  it("registers the creator as the initial Admin of their new Family", async () => {
    await familyRegistration.signsInWithoutFamily("Alice");
    await familyRegistration.createsFamily("The Smiths");
    await familyRegistration.expectsCreatorToBeInitialAdmin("Alice");
    await familyRegistration.expectsFamilyToBeCreatedAndSelected("The Smiths");
  });
});
