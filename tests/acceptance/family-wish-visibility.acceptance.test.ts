/**
 * Layer 1: Executable Specification
 *
 * Feature: Family Wish Visibility
 *
 * As a Wish Recipient
 * I want each Wish to stay scoped to its intended Family and update in real time
 * So that only the intended Family Members see it and understand sync status
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { FamilyWishVisibilitySubcutaneousDriver } from "./driver/FamilyWishVisibilitySubcutaneousDriver";
import { FamilyWishVisibilityDsl } from "./prototype/FamilyWishVisibilityDsl";

describe("Family Wish Visibility", () => {
  const driver = new FamilyWishVisibilitySubcutaneousDriver();
  const wishlist = new FamilyWishVisibilityDsl(driver);

  beforeAll(async () => {
    await driver.init();
  });

  afterAll(async () => {
    await driver.cleanup();
  });

  beforeEach(async () => {
    await driver.reset();
  });

  it("shows a Wish to Family Members in the Family where it was created", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Warm Wool Socks",
      description: "Thick winter socks",
    });

    await wishlist
      .member("Bob")
      .expectsVisibleWishForMember("The Smiths", "Alice", "Warm Wool Socks", {
        description: "Thick winter socks",
      });
  });

  it("hides a Wish from Family Members in another Family even when the Recipient belongs to both", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.hasFamily("The Joneses", "Carol");
    await wishlist.hasAdultMember("The Joneses", "Alice", { isAdmin: false });

    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Smiths-Only Teapot",
    });

    await wishlist
      .member("Bob")
      .expectsVisibleWishForMember("The Smiths", "Alice", "Smiths-Only Teapot");
    await wishlist
      .member("Carol")
      .expectsNoVisibleWishForMember(
        "The Joneses",
        "Alice",
        "Smiths-Only Teapot",
      );
  });

  it("updates open Family views in real time without refreshing when Wishes change", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await wishlist.member("Bob").viewsFamilyMemberWishes("The Smiths", "Alice");

    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Ceramic Teapot",
      description: "Handmade stoneware",
    });
    await wishlist
      .member("Bob")
      .expectsVisibleWishForMember("The Smiths", "Alice", "Ceramic Teapot", {
        description: "Handmade stoneware",
      });

    await wishlist.member("Alice").editsWish("The Smiths", "Ceramic Teapot", {
      title: "Cast Iron Teapot",
      description: "With stainless infuser",
    });
    await wishlist
      .member("Bob")
      .expectsVisibleWishForMember("The Smiths", "Alice", "Cast Iron Teapot", {
        description: "With stainless infuser",
      });
    await wishlist
      .member("Bob")
      .expectsNoVisibleWishForMember("The Smiths", "Alice", "Ceramic Teapot");

    await wishlist
      .member("Alice")
      .deletesWish("The Smiths", "Cast Iron Teapot");
    await wishlist
      .member("Bob")
      .expectsNoVisibleWishForMember("The Smiths", "Alice", "Cast Iron Teapot");
  });

  it("shows the offline indicator explaining realtime sync is paused when network connectivity is lost", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Bob").viewsFamilyMemberWishes("The Smiths", "Alice");

    await wishlist.member("Bob").losesConnectivity();

    await wishlist.member("Bob").expectsOfflineIndicatorVisible();
  });

  it("hides the offline indicator when network connectivity is restored", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await wishlist.member("Bob").viewsFamilyMemberWishes("The Smiths", "Alice");

    await wishlist.member("Bob").losesConnectivity();
    await wishlist.member("Bob").expectsOfflineIndicatorVisible();

    await wishlist.member("Bob").restoresConnectivity();
    await wishlist.member("Bob").expectsOfflineIndicatorHidden();
  });
});
