/** Layer 2: Family registration domain DSL. */
import { expect } from "vitest";
import type { FamilyRegistrationDriver } from "./FamilyRegistrationDriver";

export class FamilyRegistrationDsl {
  constructor(private readonly driver: FamilyRegistrationDriver) {}

  async signsInWithoutFamily(name: string): Promise<void> {
    await this.driver.signInWithoutFamily(name);
  }

  async createsFamily(name: string): Promise<void> {
    await this.driver.createFamily(name);
  }

  async expectsCreatorToBeInitialAdmin(name: string): Promise<void> {
    const observed = await this.driver.observeRegistration();
    expect(observed.memberName).toBe(name);
    expect(observed.memberIsAdmin).toBe(true);
    expect(observed.adminCount).toBe(1);
    expect(observed.createdBy).toBeDefined();
  }

  async expectsFamilyToBeCreatedAndSelected(name: string): Promise<void> {
    const observed = await this.driver.observeRegistration();
    expect(observed.familyName).toBe(name);
    expect(observed.familyId).toBeTruthy();
    expect(observed.selectedFamilyId).toBe(observed.familyId);
  }
}
