/**
 * Layer 1: Executable Specification
 *
 * Feature: Claims and My Claims
 *
 * As a Family Member
 * I want to claim Wishes and Gift Ideas, track them on My Claims, and unclaim them when needed
 * So that gift coordination stays accurate while Surprise Privacy remains intact
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { ClaimsAndMyClaimsSubcutaneousDriver } from "./driver/ClaimsAndMyClaimsSubcutaneousDriver";
import { ClaimsAndMyClaimsDsl } from "./prototype/ClaimsAndMyClaimsDsl";

describe("Claims and My Claims", () => {
  const driver = new ClaimsAndMyClaimsSubcutaneousDriver();
  const wishlist = new ClaimsAndMyClaimsDsl(driver);

  beforeAll(async () => {
    await driver.init();
  });

  afterAll(async () => {
    await driver.cleanup();
  });

  beforeEach(async () => {
    await driver.reset();
  });

  it("lists the current Family Member's claimed Wishes and Gift Ideas on My Claims", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Warm Wool Socks",
      description: "Thick winter socks",
    });
    await wishlist.member("Bob").addsGiftIdeaFor("The Smiths", "Alice", {
      title: "Surprise Bicycle",
      description: "Vintage red cruiser",
    });

    await wishlist
      .member("Bob")
      .claimsWish("The Smiths", "Alice", "Warm Wool Socks");
    await wishlist
      .member("Bob")
      .claimsGiftIdea("The Smiths", "Alice", "Surprise Bicycle");

    await wishlist.member("Bob").expectsMyClaim("Warm Wool Socks", {
      targetType: "wish",
      description: "Thick winter socks",
      removedFromRecipientList: false,
    });
    await wishlist.member("Bob").expectsMyClaim("Surprise Bicycle", {
      targetType: "giftIdea",
      description: "Vintage red cruiser",
      removedFromRecipientList: false,
    });
  });

  it("allows a claimant to unclaim a Wish from My Claims and removes it from that list", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Ceramic Teapot",
    });
    await wishlist
      .member("Bob")
      .claimsWish("The Smiths", "Alice", "Ceramic Teapot");
    await wishlist.member("Bob").expectsMyClaim("Ceramic Teapot");

    await wishlist.member("Bob").unclaimsFromMyClaims("Ceramic Teapot");

    await wishlist.member("Bob").expectsNoMyClaim("Ceramic Teapot");
  });

  it("allows a claimant to unclaim a Gift Idea from My Claims and removes it from that list", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Bob").addsGiftIdeaFor("The Smiths", "Alice", {
      title: "Surprise Bicycle",
    });
    await wishlist
      .member("Bob")
      .claimsGiftIdea("The Smiths", "Alice", "Surprise Bicycle");
    await wishlist.member("Bob").expectsMyClaim("Surprise Bicycle");

    await wishlist.member("Bob").unclaimsFromMyClaims("Surprise Bicycle");

    await wishlist.member("Bob").expectsNoMyClaim("Surprise Bicycle");
  });

  it("keeps a deleted claimed Wish on My Claims and marks it as removed from the Recipient's list", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Handmade Quilt",
    });
    await wishlist
      .member("Bob")
      .claimsWish("The Smiths", "Alice", "Handmade Quilt");

    await wishlist.member("Alice").deletesWish("The Smiths", "Handmade Quilt");

    await wishlist.member("Bob").expectsMyClaim("Handmade Quilt", {
      targetType: "wish",
      removedFromRecipientList: true,
    });
  });

  it("updates open Family and My Claims views in real time without refreshing when Claims change", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.hasAdultMember("The Smiths", "Charlie", { isAdmin: false });
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Cashmere Sweater",
    });

    await wishlist
      .member("Charlie")
      .viewsFamilyMemberWishes("The Smiths", "Alice");
    await wishlist.member("Bob").opensMyClaims();

    await wishlist
      .member("Bob")
      .claimsWish("The Smiths", "Alice", "Cashmere Sweater");

    await wishlist
      .member("Charlie")
      .expectsWishClaimedInFamilyView(
        "The Smiths",
        "Alice",
        "Cashmere Sweater",
        {
          byCurrentMember: false,
        },
      );

    await wishlist.member("Bob").opensMyClaims();
    await wishlist.member("Bob").expectsMyClaim("Cashmere Sweater");

    await wishlist
      .member("Bob")
      .unclaimsWishInFamilyView("The Smiths", "Alice", "Cashmere Sweater");

    await wishlist
      .member("Charlie")
      .expectsWishUnclaimedInFamilyView(
        "The Smiths",
        "Alice",
        "Cashmere Sweater",
      );

    await wishlist.member("Bob").opensMyClaims();
    await wishlist.member("Bob").expectsNoMyClaim("Cashmere Sweater");
  });

  it("allows exactly one claimant to win a concurrent Claim attempt and shows an inline conflict notice and the winning Claim state to the other", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.hasAdultMember("The Smiths", "Charlie", { isAdmin: false });
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Board Game",
    });

    await wishlist.concurrentlyClaimWish(
      "Bob",
      "Charlie",
      "The Smiths",
      "Alice",
      "Board Game",
    );

    await wishlist.expectConcurrentClaimWinnerAndConflict(
      "Bob",
      "Charlie",
      "The Smiths",
      "Alice",
      "Board Game",
    );
  });

  it("preserves Surprise Privacy by hiding Claims and hidden Gift Ideas from the Recipient", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Warm Wool Socks",
    });
    await wishlist.member("Bob").addsGiftIdeaFor("The Smiths", "Alice", {
      title: "Surprise Bicycle",
    });

    await wishlist
      .member("Bob")
      .claimsWish("The Smiths", "Alice", "Warm Wool Socks");
    await wishlist
      .member("Bob")
      .claimsGiftIdea("The Smiths", "Alice", "Surprise Bicycle");

    await wishlist
      .member("Alice")
      .expectsSurprisePrivacyIntact("The Smiths", ["Warm Wool Socks"]);
  });
});
