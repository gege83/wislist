/** Layer 2: Adult Wish Lifecycle domain DSL. */
import { expect } from "vitest";
import type {
  AdultWishInput,
  AdultWishLifecycleDriver,
} from "./AdultWishLifecycleDriver";

export class AdultWishLifecycleDsl {
  constructor(private readonly driver: AdultWishLifecycleDriver) {}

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
      opensMyWishes: async (familyName: string): Promise<void> => {
        await this.driver.openMyWishes(memberName, familyName);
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

      addsWish: async (
        familyName: string,
        wish: AdultWishInput,
      ): Promise<void> => {
        await this.driver.createWish(memberName, familyName, wish);
      },

      editsWish: async (
        familyName: string,
        currentTitle: string,
        updates: AdultWishInput,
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

      expectsActiveWish: async (
        familyName: string,
        title: string,
        options?: { description?: string },
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleMyWishes(
          memberName,
          familyName,
          { waitForTitle: title },
        );
        const match = wishes.find((w) => w.title === title);
        expect(
          match,
          `Expected "${memberName}" to see active Wish "${title}".`,
        ).toBeDefined();
        if (options?.description !== undefined) {
          expect(match?.description).toBe(options.description);
        }
      },

      expectsNoActiveWish: async (
        familyName: string,
        title: string,
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleMyWishes(
          memberName,
          familyName,
          { waitForAbsentTitle: title },
        );
        expect(
          wishes.some((w) => w.title === title),
          `Expected "${memberName}" not to see active Wish "${title}".`,
        ).toBe(false);
      },

      expectsVisibleWishForMember: async (
        familyName: string,
        recipientName: string,
        title: string,
        options?: { description?: string },
      ): Promise<void> => {
        const wishes = await this.driver.getVisibleMemberWishesInFamilyView(
          memberName,
          familyName,
          recipientName,
          { waitForTitle: title },
        );
        const match = wishes.find((w) => w.title === title);
        expect(
          match,
          `Expected "${memberName}" to see Wish "${title}" for "${recipientName}".`,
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
        const wishes = await this.driver.getVisibleMemberWishesInFamilyView(
          memberName,
          familyName,
          recipientName,
          { waitForAbsentTitle: title },
        );
        expect(
          wishes.some((w) => w.title === title),
          `Expected "${memberName}" not to see Wish "${title}" for "${recipientName}".`,
        ).toBe(false);
      },
    };
  }
}
