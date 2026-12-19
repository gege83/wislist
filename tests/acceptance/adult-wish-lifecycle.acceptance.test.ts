/**
 * Layer 1: Executable Specification
 *
 * Feature: Adult Wish Lifecycle
 *
 * As a Wish Recipient
 * I want to create, edit, and delete my own Wishes
 * So that my active wishlist reflects what I currently want
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { AdultWishLifecycleSubcutaneousDriver } from "./driver/AdultWishLifecycleSubcutaneousDriver";
import { AdultWishLifecycleDsl } from "./prototype/AdultWishLifecycleDsl";

describe("Adult Wish Lifecycle", () => {
  const driver = new AdultWishLifecycleSubcutaneousDriver();
  const wishlist = new AdultWishLifecycleDsl(driver);

  beforeAll(async () => {
    await driver.init();
  });

  afterAll(async () => {
    await driver.cleanup();
  });

  beforeEach(async () => {
    await driver.reset();
  });

  it("allows an adult Family Member to create a Wish with a title and description and see it in their active Wishes", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");

    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Warm Wool Socks",
      description: "Thick winter socks",
    });

    await wishlist
      .member("Alice")
      .expectsActiveWish("The Smiths", "Warm Wool Socks", {
        description: "Thick winter socks",
      });
  });

  it("allows an adult Family Member to edit their Wish and see the updated content", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Warm Wool Socks",
      description: "Thick winter socks",
    });

    await wishlist.member("Alice").editsWish("The Smiths", "Warm Wool Socks", {
      title: "Merino Wool Socks",
      description: "Breathable hiking socks",
    });

    await wishlist
      .member("Alice")
      .expectsActiveWish("The Smiths", "Merino Wool Socks", {
        description: "Breathable hiking socks",
      });
    await wishlist
      .member("Alice")
      .expectsNoActiveWish("The Smiths", "Warm Wool Socks");
  });

  it("allows an adult Family Member to delete their Wish and removes it from their active Wishes", async () => {
    await wishlist.hasFamily("The Smiths", "Alice");
    await wishlist.member("Alice").addsWish("The Smiths", {
      title: "Warm Wool Socks",
      description: "Thick winter socks",
    });

    await wishlist.member("Alice").deletesWish("The Smiths", "Warm Wool Socks");

    await wishlist
      .member("Alice")
      .expectsNoActiveWish("The Smiths", "Warm Wool Socks");
  });

  it("updates open Family Member views in real time without refreshing when Wishes change", async () => {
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
});
