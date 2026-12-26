/** Layer 2: Family Wish Visibility domain DSL. */
import { expect } from "vitest";
import type {
  FamilyWishVisibilityDriver,
  WishVisibilityInput,
} from "./FamilyWishVisibilityDriver";

export class FamilyWishVisibilityDsl {
  constructor(private readonly driver: FamilyWishVisibilityDriver) {}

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

  member(memberName: string) {
    return {
      addsWish: async (
        familyName: string,
        wish: WishVisibilityInput,
      ): Promise<void> => {
        await this.driver.createWish(memberName, familyName, wish);
      },

      editsWish: async (
        familyName: string,
        currentTitle: string,
        updates: WishVisibilityInput,
      ): Promise<void> => {
        await this.driver.editWish(
          memberName,
          familyName,
          currentTitle,
          updates,
        );
      },

      deletesWish: async (
        familyName: string,
        wishTitle: string,
      ): Promise<void> => {
        await this.driver.deleteWish(memberName, familyName, wishTitle);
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

      expectsVisibleWishForMember: async (
        familyName: string,
        recipientName: string,
        title: string,
        options?: { description?: string },
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleWishesForMember(
          memberName,
          familyName,
          recipientName,
          { waitForTitle: title },
        );
        const match = wishes.find((w) => w.title === title);
        expect(
          match,
          `Expected "${memberName}" to see Wish "${title}" for "${recipientName}" in "${familyName}".`,
        ).toBeDefined();
        if (options?.description !== undefined) {
          expect(match?.description).toBe(options.description);
        }
      },

      expectsNoVisibleWishForMember: async (
        familyName: string,
        recipientName: string,
        title: string,
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleWishesForMember(
          memberName,
          familyName,
          recipientName,
          { waitForAbsentTitle: title },
        );
        expect(
          wishes.some((w) => w.title === title),
          `Expected "${memberName}" not to see Wish "${title}" for "${recipientName}" in "${familyName}".`,
        ).toBe(false);
      },

      losesConnectivity: async (): Promise<void> => {
        await this.driver.loseNetworkConnectivity(memberName);
      },

      restoresConnectivity: async (): Promise<void> => {
        await this.driver.restoreNetworkConnectivity(memberName);
      },

      expectsOfflineIndicatorVisible: async (): Promise<void> => {
        const indicator = await this.driver.getOfflineIndicator(memberName);
        expect(indicator.visible).toBe(true);
        expect(indicator.message).toMatch(/offline/i);
        expect(indicator.message).toMatch(/paused/i);
      },

      expectsOfflineIndicatorHidden: async (): Promise<void> => {
        const indicator = await this.driver.getOfflineIndicator(memberName);
        expect(indicator.visible).toBe(false);
      },
    };
  }
}
