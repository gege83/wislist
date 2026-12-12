/** Layer 2: Managed Child Profile and Guardianship domain DSL. */
import { expect } from "vitest";
import type { ManagedChildGuardianshipDriver } from "./ManagedChildGuardianshipDriver";

export class ManagedChildGuardianshipDsl {
  constructor(private readonly driver: ManagedChildGuardianshipDriver) {}

  async hasFamily(familyName: string, adminName: string): Promise<void> {
    await this.driver.createFamily(familyName, adminName);
  }

  async hasAdultMember(
    familyName: string,
    memberName: string,
    options?: { isAdmin?: boolean },
  ): Promise<void> {
    await this.driver.addAdultMember(familyName, memberName, options);
  }

  async hasManagedChildProfile(
    familyName: string,
    childName: string,
    createdByAdmin: string,
  ): Promise<void> {
    await this.driver.createManagedChildProfile(
      createdByAdmin,
      familyName,
      childName,
    );
  }

  member(memberName: string) {
    return {
      createsManagedChildProfile: async (
        familyName: string,
        childName: string,
      ): Promise<void> => {
        await this.driver.createManagedChildProfile(
          memberName,
          familyName,
          childName,
        );
      },
      assignsGuardian: async (
        familyName: string,
        childName: string,
        targetAdultName: string,
      ): Promise<void> => {
        await this.driver.assignGuardian(
          memberName,
          familyName,
          childName,
          targetAdultName,
        );
      },
      removesGuardian: async (
        familyName: string,
        childName: string,
        targetAdultName: string,
      ): Promise<void> => {
        await this.driver.removeGuardian(
          memberName,
          familyName,
          childName,
          targetAdultName,
        );
      },
      cannotRemoveLastGuardian: async (
        familyName: string,
        childName: string,
        targetAdultName: string,
        expectedFeedback: string,
      ): Promise<void> => {
        const result = await this.driver.attemptRemoveLastGuardian(
          memberName,
          familyName,
          childName,
          targetAdultName,
        );
        expect(result.rejected).toBe(true);
        expect(result.error).toContain(expectedFeedback);
      },
      cannotAssignGuardian: async (
        familyName: string,
        childName: string,
        targetAdultName: string,
      ): Promise<void> => {
        const result = await this.driver.attemptAssignGuardianUnauthorized(
          memberName,
          familyName,
          childName,
          targetAdultName,
        );
        expect(result.rejected).toBe(true);
      },
    };
  }

  managedChild(childName: string, familyName: string) {
    return {
      expectsVisibleInMemberListTo: async (
        observerName: string,
      ): Promise<void> => {
        const state = await this.driver.getChildProfileState(
          familyName,
          childName,
          observerName,
        );
        expect(state.existsInFamily).toBe(true);
        expect(state.isVisibleInMemberList).toBe(true);
      },
      expectsNotInFamilyFor: async (observerName: string): Promise<void> => {
        const state = await this.driver.getChildProfileState(
          familyName,
          childName,
          observerName,
        );
        expect(state.existsInFamily).toBe(false);
        expect(state.isVisibleInMemberList).toBe(false);
      },
      expectsGuardians: async (
        expectedGuardians: string[],
        observedBy: string,
      ): Promise<void> => {
        const state = await this.driver.getChildProfileState(
          familyName,
          childName,
          observedBy,
        );
        expect(state.existsInFamily).toBe(true);
        expect([...state.guardianNames].sort()).toEqual(
          [...expectedGuardians].sort(),
        );
        if (state.displayedGuardianNames !== undefined) {
          expect([...state.displayedGuardianNames].sort()).toEqual(
            [...expectedGuardians].sort(),
          );
        }
      },
      expectsCanManageWishesFor: async (
        observerName: string,
      ): Promise<void> => {
        const state = await this.driver.getChildProfileState(
          familyName,
          childName,
          observerName,
        );
        expect(state.observerCanManageChildWishes).toBe(true);
      },
      expectsCannotManageWishesFor: async (
        observerName: string,
      ): Promise<void> => {
        const state = await this.driver.getChildProfileState(
          familyName,
          childName,
          observerName,
        );
        expect(state.observerCanManageChildWishes).toBe(false);
      },
    };
  }
}
