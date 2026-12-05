/**
 * Layer 1: Executable Specification (Dave Farley Modern Software Engineering)
 *
 * Feature: Surprise Privacy & Gift Coordination
 *
 * As an Adult Family Member
 * I want to share my wishes and secretly coordinate gifts for others in my Family
 * So that gift ideas and claims remain a complete surprise to the recipient
 */

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { WishlistAppDsl } from "./prototype/dsl";
import { SubcutaneousDriver } from "./driver/SubcutaneousDriver";
import { createAcceptanceTestEnvironment } from "./harness/acceptanceHarness";
import { cleanupModularFirestoreAdapters } from "../helpers/firestore";

describe("Surprise Privacy & Gift Coordination", () => {
  let testEnv: RulesTestEnvironment;
  let driver: SubcutaneousDriver;
  let wishlist: WishlistAppDsl;

  beforeAll(async () => {
    testEnv = await createAcceptanceTestEnvironment("surprise-privacy");
  });

  afterAll(async () => {
    if (driver) {
      await driver.cleanup();
    }
    if (testEnv) {
      await cleanupModularFirestoreAdapters(testEnv);
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    driver = new SubcutaneousDriver(testEnv);
    wishlist = new WishlistAppDsl(driver);
  });

  afterEach(async () => {
    if (driver) {
      await driver.cleanup();
    }
  });

  it("1. Wish Claiming: hides claims from the recipient while showing them to other family members", async () => {
    // Given a Family "The Smiths" with adult members Alice, Bob, and Charlie
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");
    const bob = await smiths.withMember("Bob", "adult");
    const charlie = await smiths.withMember("Charlie", "adult");

    // And Alice has added a wish "Warm Wool Socks"
    const wish = await alice.addsWish({
      title: "Warm Wool Socks",
      description: "Thick winter socks",
    });

    // When Bob claims Alice's wish
    await bob.claimsWish(wish);

    // Then Bob can see that Alice's wish is claimed by him
    await bob.expectsWish(wish).toBeClaimedBy("Bob");

    // And Charlie can see that Alice's wish is claimed by Bob
    await charlie.expectsWish(wish).toBeClaimedBy("Bob");

    // But Alice (the Recipient) cannot see that her wish has been claimed
    await alice.expectsWish(wish).toNotBeClaimed();
  });

  it("2. Wish Unclaiming: returns wish to unclaimed state for others while recipient perceives no change", async () => {
    // Given a Family with Alice, Bob, and Charlie where Bob has claimed Alice's wish
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");
    const bob = await smiths.withMember("Bob", "adult");
    const charlie = await smiths.withMember("Charlie", "adult");

    const wish = await alice.addsWish({ title: "Ceramic Teapot" });
    await bob.claimsWish(wish);

    // When Bob unclaims Alice's wish
    await bob.unclaimsWish(wish);

    // Then Bob and Charlie observe the wish as no longer claimed
    await bob.expectsWish(wish).toNotBeClaimed();
    await charlie.expectsWish(wish).toNotBeClaimed();

    // And Alice still observes her wish as unclaimed
    await alice.expectsWish(wish).toNotBeClaimed();
  });

  it("3. Gift Idea Secrecy: ensures hidden gift ideas are visible to other members but completely invisible to recipient", async () => {
    // Given a Family with Alice, Bob, and Charlie
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");
    const bob = await smiths.withMember("Bob", "adult");
    const charlie = await smiths.withMember("Charlie", "adult");

    // When Bob adds a hidden gift idea for Alice
    const surpriseBike = await bob.addsGiftIdeaFor(alice, {
      title: "Surprise Bicycle",
      description: "Vintage red cruiser",
    });

    // Then Bob can see the hidden gift idea for Alice
    await bob.expectsToSeeGiftIdea(surpriseBike);

    // And Charlie can see the hidden gift idea for Alice
    await charlie.expectsToSeeGiftIdea(surpriseBike);

    // But Alice (the Recipient) cannot see or query the secret gift idea
    await alice.expectsToNotSeeGiftIdea(surpriseBike);
  });

  it("4. Gift Idea Claiming: allows claiming secret gift ideas while recipient remains in the dark", async () => {
    // Given Bob added a hidden gift idea for Alice
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");
    const bob = await smiths.withMember("Bob", "adult");
    const charlie = await smiths.withMember("Charlie", "adult");

    const surpriseBike = await bob.addsGiftIdeaFor(alice, {
      title: "Surprise Bicycle",
    });

    // When Charlie claims Bob's gift idea for Alice
    await charlie.claimsGiftIdea(surpriseBike);

    // Then Charlie and Bob see that Charlie claimed the secret gift idea
    const charlieView = await charlie.expectsToSeeGiftIdea(surpriseBike);
    expect(charlieView.isClaimed).toBe(true);
    expect(charlieView.claimedByName).toBe("Charlie");

    const bobView = await bob.expectsToSeeGiftIdea(surpriseBike);
    expect(bobView.isClaimed).toBe(true);
    expect(bobView.claimedByName).toBe("Charlie");

    // But Alice still has zero visibility into the secret idea or its claim
    await alice.expectsToNotSeeGiftIdea(surpriseBike);
  });

  it("5. Self-Claim Prohibition: prevents the recipient from claiming their own wish", async () => {
    // Given a Family with Alice
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");

    const wish = await alice.addsWish({ title: "Cashmere Sweater" });

    // When Alice attempts to claim her own wish
    // Then the action is rejected by domain rules
    await expect(alice.claimsWish(wish)).rejects.toThrow(
      /cannot claim an item intended for yourself/i,
    );
  });

  it("6. Concurrent Claims Race Condition: allows exactly one claim to succeed when members claim simultaneously", async () => {
    // Given Alice has an unclaimed wish, and both Bob and Charlie attempt to claim it at the same moment
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");
    const bob = await smiths.withMember("Bob", "adult");
    const charlie = await smiths.withMember("Charlie", "adult");

    const wish = await alice.addsWish({ title: "Handmade Quilt" });

    // When Bob and Charlie submit claim operations concurrently
    const results = await Promise.allSettled([
      bob.claimsWish(wish),
      charlie.claimsWish(wish),
    ]);

    const successes = results.filter((r) => r.status === "fulfilled");
    const rejections = results.filter((r) => r.status === "rejected");

    // Then exactly one claim succeeds and the other is rejected with a conflict error
    expect(successes).toHaveLength(1);
    expect(rejections).toHaveLength(1);
    expect((rejections[0] as PromiseRejectedResult).reason.message).toMatch(
      /already been claimed/i,
    );

    // And Alice's Surprise Privacy is preserved throughout
    await alice.expectsWish(wish).toNotBeClaimed();
  });

  it("7. Unclaimed Filter: shows unclaimed wishes and gift ideas by default and cannot filter the member's own wishes", async () => {
    // Given Alice, Bob, and Charlie have joined a Family
    const smiths = await wishlist.createFamily("The Smiths", "Alice");
    const alice = await smiths.member("Alice");
    const bob = await smiths.withMember("Bob", "adult");
    const charlie = await smiths.withMember("Charlie", "adult");

    // And Bob has a wish in his own list
    await bob.addsWish({ title: "Bob's Own Wish" });

    // And Alice has both claimed and unclaimed wishes
    const claimedWish = await alice.addsWish({ title: "Claimed Wish" });
    await alice.addsWish({ title: "Unclaimed Wish" });

    // And Alice has both claimed and unclaimed gift ideas
    const claimedGiftIdea = await charlie.addsGiftIdeaFor(alice, {
      title: "Claimed Gift Idea",
    });
    await charlie.addsGiftIdeaFor(alice, {
      title: "Unclaimed Gift Idea",
    });

    // And Charlie claims a wish while Bob claims a gift idea
    await charlie.claimsWish(claimedWish);
    await bob.claimsGiftIdea(claimedGiftIdea);

    // When Bob views Alice's Family page
    await bob.viewsFamilyMember("Alice");

    // Then the single unclaimed-only filter is enabled by default
    await bob.expectsUnclaimedOnlyFilterToBeEnabled();

    // And only unclaimed wishes and gift ideas are visible
    await bob.expectsWishToBeVisible("Unclaimed Wish");
    await bob.expectsWishToBeHidden("Claimed Wish");
    await bob.expectsGiftIdeaToBeVisible("Unclaimed Gift Idea");
    await bob.expectsGiftIdeaToBeHidden("Claimed Gift Idea");

    // When Bob turns the filter off
    await bob.setsUnclaimedOnlyFilter(false);

    // Then claimed wishes and gift ideas are visible again
    await bob.expectsWishToBeVisible("Claimed Wish");
    await bob.expectsGiftIdeaToBeVisible("Claimed Gift Idea");

    // When Bob turns the filter back on
    await bob.setsUnclaimedOnlyFilter(true);

    // Then claimed wishes and gift ideas are hidden again
    await bob.expectsWishToBeHidden("Claimed Wish");
    await bob.expectsGiftIdeaToBeHidden("Claimed Gift Idea");

    // And Bob's own wishes remain unfiltered, without an unclaimed-only control
    await bob.viewsMyWishes();
    await bob.expectsWishToBeVisible("Bob's Own Wish");
    await bob.expectsUnclaimedOnlyFilterToBeUnavailable();
  });
});
