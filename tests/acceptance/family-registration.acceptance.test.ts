/** Layer 1: Executable Family Registration specification. */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { createAcceptanceTestEnvironment } from "./harness/acceptanceHarness";
import { FamilyRegistrationSubcutaneousDriver } from "./driver/FamilyRegistrationSubcutaneousDriver";
import { FamilyRegistrationDsl } from "./prototype/FamilyRegistrationDsl";
import { cleanupModularFirestoreAdapters } from "../helpers/firestore";

describe("Family Registration", () => {
  let testEnv: RulesTestEnvironment;
  let driver: FamilyRegistrationSubcutaneousDriver;
  let familyRegistration: FamilyRegistrationDsl;

  beforeAll(async () => {
    testEnv = await createAcceptanceTestEnvironment("family-registration");
  });
  afterAll(async () => {
    driver?.cleanup();
    await cleanupModularFirestoreAdapters(testEnv);
    await testEnv?.cleanup();
  });
  beforeEach(async () => {
    driver?.cleanup();
    await testEnv.clearFirestore();
    driver = new FamilyRegistrationSubcutaneousDriver(testEnv);
    familyRegistration = new FamilyRegistrationDsl(driver);
  });

  it("registers the creator as the initial Admin of their new Family", async () => {
    await familyRegistration.signsInWithoutFamily("Alice");
    await familyRegistration.createsFamily("The Smiths");
    await familyRegistration.expectsCreatorToBeInitialAdmin("Alice");
    await familyRegistration.expectsFamilyToBeCreatedAndSelected("The Smiths");
  });
});
