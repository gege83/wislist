/** Layer 2: Family administration domain DSL. */
import { expect } from "vitest";
import type { FamilyAdministrationDriver } from "./FamilyAdministrationDriver";

export class FamilyAdministrationDsl {
  constructor(private readonly driver: FamilyAdministrationDriver) {}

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

  admin(adminName: string) {
    return {
      promotes: async (memberName: string): Promise<void> => {
        await this.driver.promoteMemberToAdmin(adminName, memberName);
      },
      demotes: async (memberName: string): Promise<void> => {
        await this.driver.demoteAdmin(adminName, memberName);
      },
      removes: async (memberName: string): Promise<void> => {
        await this.driver.removeMember(adminName, memberName);
      },
      softDeletesFamily: async (): Promise<void> => {
        await this.driver.softDeleteFamily(adminName);
      },
      cannotDemoteLastAdmin: async (
        memberName: string,
        expectedFeedback: string,
      ): Promise<void> => {
        const result = await this.driver.attemptDemoteLastAdmin(
          adminName,
          memberName,
        );
        expect(result.uiDisabled).toBe(true);
        expect(result.error).toContain(expectedFeedback);
      },
      cannotRemoveLastAdmin: async (
        memberName: string,
        expectedFeedback: string,
      ): Promise<void> => {
        const result = await this.driver.attemptRemoveLastAdmin(
          adminName,
          memberName,
        );
        expect(result.uiDisabled).toBe(true);
        expect(result.error).toContain(expectedFeedback);
      },
    };
  }

  member(memberName: string) {
    return {
      removesThemselves: async (): Promise<void> => {
        await this.driver.selfRemoveFromFamily(memberName);
      },
      expectsRoleInFamily: async (
        familyName: string,
        expected: { isAdmin: boolean; uiRoleLabel?: string },
        observedBy?: string,
      ): Promise<void> => {
        const state = await this.driver.getMemberState(
          familyName,
          memberName,
          observedBy,
        );
        expect(state.isActiveMember).toBe(true);
        expect(state.isAdmin).toBe(expected.isAdmin);
        if (expected.uiRoleLabel !== undefined) {
          expect(state.uiRoleLabel).toBe(expected.uiRoleLabel);
        }
      },
      expectsNotActiveInFamily: async (
        familyName: string,
        observedBy?: string,
      ): Promise<void> => {
        const state = await this.driver.getMemberState(
          familyName,
          memberName,
          observedBy,
        );
        expect(state.isActiveMember).toBe(false);
      },
    };
  }

  async expectsFamilyNotActive(
    familyName: string,
    observedBy: string,
  ): Promise<void> {
    const state = await this.driver.getFamilyActiveState(
      familyName,
      observedBy,
    );
    expect(state.isShownAsActive).toBe(false);
    expect(state.isSoftDeleted).toBe(true);
  }
}
