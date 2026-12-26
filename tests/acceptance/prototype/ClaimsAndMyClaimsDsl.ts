/** Layer 2: Claims and My Claims domain DSL. */
import { expect } from "vitest";
import type {
  ClaimTargetInput,
  ClaimsAndMyClaimsDriver,
  FamilyClaimTargetObservation,
} from "./ClaimsAndMyClaimsDriver";

export class ClaimsAndMyClaimsDsl {
  constructor(private readonly driver: ClaimsAndMyClaimsDriver) {}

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

  async concurrentlyClaimWish(
    firstMemberName: string,
    secondMemberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void> {
    await this.driver.concurrentlyClaimWish(
      firstMemberName,
      secondMemberName,
      familyName,
      recipientName,
      wishTitle,
    );
  }

  async expectConcurrentClaimWinnerAndConflict(
    firstMemberName: string,
    secondMemberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void> {
    const firstWishes = await this.driver.getFamilyViewWishes(
      firstMemberName,
      familyName,
      recipientName,
      { waitForClaimedTitle: wishTitle },
    );
    const secondWishes = await this.driver.getFamilyViewWishes(
      secondMemberName,
      familyName,
      recipientName,
      { waitForClaimedTitle: wishTitle },
    );

    const first = firstWishes.find((w) => w.title === wishTitle);
    const second = secondWishes.find((w) => w.title === wishTitle);

    expect(first).toBeDefined();
    expect(second).toBeDefined();

    const outcomes: Array<{
      memberName: string;
      observation: FamilyClaimTargetObservation;
    }> = [
      { memberName: firstMemberName, observation: first! },
      { memberName: secondMemberName, observation: second! },
    ];

    const winners = outcomes.filter(
      (o) => o.observation.claimedByCurrentMember,
    );
    const losers = outcomes.filter(
      (o) => !o.observation.claimedByCurrentMember,
    );

    expect(
      winners,
      `Expected exactly one claimant to win "${wishTitle}", got ${winners.length}.`,
    ).toHaveLength(1);
    expect(
      losers,
      `Expected exactly one claimant to lose "${wishTitle}", got ${losers.length}.`,
    ).toHaveLength(1);

    const winner = winners[0]!;
    const loser = losers[0]!;

    expect(winner.observation.isClaimed).toBe(true);
    expect(winner.observation.canUnclaim).toBe(true);
    expect(winner.observation.conflictNotice).toBeUndefined();

    expect(loser.observation.isClaimed).toBe(true);
    expect(loser.observation.canClaim).toBe(false);
    expect(loser.observation.canUnclaim).toBe(false);
    expect(loser.observation.conflictNotice).toBeTruthy();
  }

  member(memberName: string) {
    return {
      addsWish: async (
        familyName: string,
        wish: ClaimTargetInput,
      ): Promise<void> => {
        await this.driver.createWish(memberName, familyName, wish);
      },

      deletesWish: async (
        familyName: string,
        wishTitle: string,
      ): Promise<void> => {
        await this.driver.deleteWish(memberName, familyName, wishTitle);
      },

      addsGiftIdeaFor: async (
        familyName: string,
        recipientName: string,
        idea: ClaimTargetInput,
      ): Promise<void> => {
        await this.driver.addGiftIdea(
          memberName,
          familyName,
          recipientName,
          idea,
        );
      },

      viewsFamilyMemberWishes: async (
        familyName: string,
        recipientName: string,
      ): Promise<void> => {
        await this.driver.openMemberWishesInFamilyView(
          memberName,
          familyName,
          recipientName,
        );
      },

      opensMyClaims: async (): Promise<void> => {
        await this.driver.openMyClaims(memberName);
      },

      claimsWish: async (
        familyName: string,
        recipientName: string,
        wishTitle: string,
      ): Promise<void> => {
        await this.driver.claimWish(
          memberName,
          familyName,
          recipientName,
          wishTitle,
        );
      },

      unclaimsWishInFamilyView: async (
        familyName: string,
        recipientName: string,
        wishTitle: string,
      ): Promise<void> => {
        await this.driver.unclaimWishInFamilyView(
          memberName,
          familyName,
          recipientName,
          wishTitle,
        );
      },

      claimsGiftIdea: async (
        familyName: string,
        recipientName: string,
        ideaTitle: string,
      ): Promise<void> => {
        await this.driver.claimGiftIdea(
          memberName,
          familyName,
          recipientName,
          ideaTitle,
        );
      },

      unclaimsFromMyClaims: async (title: string): Promise<void> => {
        await this.driver.unclaimFromMyClaims(memberName, title);
      },

      expectsMyClaim: async (
        title: string,
        options?: {
          targetType?: "wish" | "giftIdea";
          description?: string;
          removedFromRecipientList?: boolean;
        },
      ): Promise<void> => {
        const claims = await this.driver.getMyClaims(memberName, {
          waitForTitle: title,
          waitForRemovedTitle: options?.removedFromRecipientList
            ? title
            : undefined,
        });
        const match = claims.find((c) => c.title === title);
        expect(
          match,
          `Expected "${memberName}" to see "${title}" in My Claims.`,
        ).toBeDefined();
        if (options?.targetType !== undefined) {
          expect(match?.targetType).toBe(options.targetType);
        }
        if (options?.description !== undefined) {
          expect(match?.description).toBe(options.description);
        }
        if (options?.removedFromRecipientList !== undefined) {
          expect(match?.removedFromRecipientList).toBe(
            options.removedFromRecipientList,
          );
        }
      },

      expectsNoMyClaim: async (title: string): Promise<void> => {
        const claims = await this.driver.getMyClaims(memberName, {
          waitForAbsentTitle: title,
        });
        expect(
          claims.some((c) => c.title === title),
          `Expected "${memberName}" not to see "${title}" in My Claims.`,
        ).toBe(false);
      },

      expectsWishClaimedInFamilyView: async (
        familyName: string,
        recipientName: string,
        wishTitle: string,
        options?: { byCurrentMember?: boolean },
      ): Promise<void> => {
        const wishes = await this.driver.getFamilyViewWishes(
          memberName,
          familyName,
          recipientName,
          { waitForClaimedTitle: wishTitle },
        );
        const match = wishes.find((w) => w.title === wishTitle);
        expect(
          match,
          `Expected "${memberName}" to see Wish "${wishTitle}" for "${recipientName}".`,
        ).toBeDefined();
        expect(match?.isClaimed).toBe(true);
        if (options?.byCurrentMember !== undefined) {
          expect(match?.claimedByCurrentMember).toBe(options.byCurrentMember);
        }
      },

      expectsWishUnclaimedInFamilyView: async (
        familyName: string,
        recipientName: string,
        wishTitle: string,
      ): Promise<void> => {
        const wishes = await this.driver.getFamilyViewWishes(
          memberName,
          familyName,
          recipientName,
          { waitForUnclaimedTitle: wishTitle },
        );
        const match = wishes.find((w) => w.title === wishTitle);
        expect(
          match,
          `Expected "${memberName}" to see Wish "${wishTitle}" for "${recipientName}".`,
        ).toBeDefined();
        expect(match?.isClaimed).toBe(false);
      },

      expectsGiftIdeaClaimedInFamilyView: async (
        familyName: string,
        recipientName: string,
        ideaTitle: string,
        options?: { byCurrentMember?: boolean },
      ): Promise<void> => {
        const ideas = await this.driver.getFamilyViewGiftIdeas(
          memberName,
          familyName,
          recipientName,
          { waitForClaimedTitle: ideaTitle },
        );
        const match = ideas.find((i) => i.title === ideaTitle);
        expect(
          match,
          `Expected "${memberName}" to see Gift Idea "${ideaTitle}" for "${recipientName}".`,
        ).toBeDefined();
        expect(match?.isClaimed).toBe(true);
        if (options?.byCurrentMember !== undefined) {
          expect(match?.claimedByCurrentMember).toBe(options.byCurrentMember);
        }
      },

      expectsSurprisePrivacyIntact: async (
        familyName: string,
        expectedVisibleWishTitles: string[],
      ): Promise<void> => {
        const observation = await this.driver.observeRecipientSurprisePrivacy(
          memberName,
          familyName,
        );
        expect(observation.visibleWishTitles).toEqual(
          expect.arrayContaining(expectedVisibleWishTitles),
        );
        expect(observation.wishesRevealClaimStatus).toBe(false);
        expect(observation.canSeeGiftIdeas).toBe(false);
        expect(observation.canSeeClaims).toBe(false);
      },
    };
  }
}
