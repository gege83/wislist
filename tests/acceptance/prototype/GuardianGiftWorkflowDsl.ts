/** Layer 2: Guardian Gift Workflow domain DSL. */
import { expect } from "vitest";
import type {
  GuardianGiftWorkflowDriver,
  GuardianWishInput,
} from "./GuardianGiftWorkflowDriver";

export class GuardianGiftWorkflowDsl {
  constructor(private readonly driver: GuardianGiftWorkflowDriver) {}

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

  async hasGuardian(
    familyName: string,
    childName: string,
    guardianName: string,
    assignedBy: string,
  ): Promise<void> {
    await this.driver.assignGuardian(
      assignedBy,
      familyName,
      childName,
      guardianName,
    );
  }

  member(memberName: string) {
    return {
      viewsManagedChild: async (
        familyName: string,
        childName: string,
      ): Promise<void> => {
        await this.driver.openManagedChildView(
          memberName,
          familyName,
          childName,
        );
      },

      addsChildWish: async (
        familyName: string,
        childName: string,
        wish: GuardianWishInput,
      ): Promise<void> => {
        await this.driver.createChildWish(
          memberName,
          familyName,
          childName,
          wish,
        );
      },

      editsChildWish: async (
        familyName: string,
        childName: string,
        currentTitle: string,
        updates: GuardianWishInput,
      ): Promise<void> => {
        await this.driver.editChildWish(
          memberName,
          familyName,
          childName,
          currentTitle,
          updates,
        );
      },

      deletesChildWish: async (
        familyName: string,
        childName: string,
        wishTitle: string,
      ): Promise<void> => {
        await this.driver.deleteChildWish(
          memberName,
          familyName,
          childName,
          wishTitle,
        );
      },

      addsGiftIdeaForChild: async (
        familyName: string,
        childName: string,
        idea: GuardianWishInput,
      ): Promise<void> => {
        await this.driver.addGiftIdeaForChild(
          memberName,
          familyName,
          childName,
          idea,
        );
      },

      claimsChildWish: async (
        familyName: string,
        childName: string,
        wishTitle: string,
      ): Promise<void> => {
        await this.driver.claimChildWish(
          memberName,
          familyName,
          childName,
          wishTitle,
        );
      },

      claimsChildGiftIdea: async (
        familyName: string,
        childName: string,
        ideaTitle: string,
      ): Promise<void> => {
        await this.driver.claimChildGiftIdea(
          memberName,
          familyName,
          childName,
          ideaTitle,
        );
      },

      expectsToSeeChildWish: async (
        familyName: string,
        childName: string,
        title: string,
        expected?: { description?: string; includeClaimed?: boolean },
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleWishesForChild(
          memberName,
          familyName,
          childName,
          {
            includeClaimed: expected?.includeClaimed,
            waitForTitle: title,
          },
        );
        const match = wishes.find((w) => w.title === title);
        expect(match).toBeDefined();
        if (expected?.description !== undefined) {
          expect(match?.description).toBe(expected.description);
        }
      },

      expectsNotToSeeChildWish: async (
        familyName: string,
        childName: string,
        title: string,
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleWishesForChild(
          memberName,
          familyName,
          childName,
          {
            includeClaimed: true,
            waitForAbsentTitle: title,
          },
        );
        expect(wishes.some((w) => w.title === title)).toBe(false);
      },

      expectsToSeeChildGiftIdea: async (
        familyName: string,
        childName: string,
        title: string,
        expected?: { description?: string; includeClaimed?: boolean },
      ): Promise<void> => {
        const ideas = await this.driver.getVisibleGiftIdeasForChild(
          memberName,
          familyName,
          childName,
          {
            includeClaimed: expected?.includeClaimed,
            waitForTitle: title,
          },
        );
        const match = ideas.find((i) => i.title === title);
        expect(match).toBeDefined();
        if (expected?.description !== undefined) {
          expect(match?.description).toBe(expected.description);
        }
      },
    };
  }

  managedChild(childName: string, familyName: string) {
    return {
      expectsSurprisePrivacyPreserved: async (
        expectedVisibleWishTitles: string[],
      ): Promise<void> => {
        const observation = await this.driver.observeChildSurprisePrivacy(
          familyName,
          childName,
        );
        expect([...observation.visibleWishTitles].sort()).toEqual(
          [...expectedVisibleWishTitles].sort(),
        );
        expect(observation.wishesRevealClaimStatus).toBe(false);
        expect(observation.canSeeGiftIdeas).toBe(false);
        expect(observation.canSeeClaims).toBe(false);
      },
    };
  }
}
