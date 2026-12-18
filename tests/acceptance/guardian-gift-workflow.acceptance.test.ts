/**
 * Layer 1: Executable Specification
 *
 * Feature: Guardian Gift Workflow for Managed Child Profiles
 *
 * As a Guardian
 * I want to maintain a Managed Child Profile's Wishes and view hidden Gift Ideas
 * So that I can coordinate gifts while Surprise Privacy is preserved for the child
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { GuardianGiftWorkflowSubcutaneousDriver } from "./driver/GuardianGiftWorkflowSubcutaneousDriver";
import { GuardianGiftWorkflowDsl } from "./prototype/GuardianGiftWorkflowDsl";

describe("Guardian Gift Workflow", () => {
  const driver = new GuardianGiftWorkflowSubcutaneousDriver();
  const workflow = new GuardianGiftWorkflowDsl(driver);

  beforeAll(async () => {
    await driver.init();
  });

  afterAll(async () => {
    await driver.cleanup();
  });

  beforeEach(async () => {
    await driver.reset();
  });

  it("allows a Guardian to create a Managed Child's Wish", async () => {
    await workflow.hasFamily("The Smiths", "Alice");
    await workflow.hasManagedChildProfile("The Smiths", "Timmy", "Alice");

    await workflow.member("Alice").addsChildWish("The Smiths", "Timmy", {
      title: "Wooden Train Set",
      description: "With extra curved tracks",
    });

    await workflow
      .member("Alice")
      .expectsToSeeChildWish("The Smiths", "Timmy", "Wooden Train Set", {
        description: "With extra curved tracks",
      });
  });

  it("allows a Guardian to edit a Managed Child's Wish", async () => {
    await workflow.hasFamily("The Smiths", "Alice");
    await workflow.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await workflow.member("Alice").addsChildWish("The Smiths", "Timmy", {
      title: "Wooden Train Set",
      description: "Starter track",
    });

    await workflow
      .member("Alice")
      .editsChildWish("The Smiths", "Timmy", "Wooden Train Set", {
        title: "Deluxe Wooden Train Set",
        description: "Includes bridge and station",
      });

    await workflow
      .member("Alice")
      .expectsToSeeChildWish("The Smiths", "Timmy", "Deluxe Wooden Train Set", {
        description: "Includes bridge and station",
      });
    await workflow
      .member("Alice")
      .expectsNotToSeeChildWish("The Smiths", "Timmy", "Wooden Train Set");
  });

  it("allows a Guardian to delete a Managed Child's Wish", async () => {
    await workflow.hasFamily("The Smiths", "Alice");
    await workflow.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await workflow.member("Alice").addsChildWish("The Smiths", "Timmy", {
      title: "Wooden Train Set",
    });

    await workflow
      .member("Alice")
      .deletesChildWish("The Smiths", "Timmy", "Wooden Train Set");

    await workflow
      .member("Alice")
      .expectsNotToSeeChildWish("The Smiths", "Timmy", "Wooden Train Set");
  });

  it("allows another adult Family Member to add a hidden Gift Idea and lets the Guardian see both Wishes and Gift Ideas", async () => {
    await workflow.hasFamily("The Smiths", "Alice");
    await workflow.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await workflow.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await workflow.member("Alice").addsChildWish("The Smiths", "Timmy", {
      title: "Wooden Train Set",
    });

    await workflow.member("Bob").addsGiftIdeaForChild("The Smiths", "Timmy", {
      title: "Space Encyclopedia",
      description: "Illustrated hardcover",
    });

    await workflow
      .member("Alice")
      .expectsToSeeChildWish("The Smiths", "Timmy", "Wooden Train Set");
    await workflow
      .member("Alice")
      .expectsToSeeChildGiftIdea("The Smiths", "Timmy", "Space Encyclopedia", {
        description: "Illustrated hardcover",
      });
  });

  it("preserves Surprise Privacy for the Managed Child against Gift Ideas and Claims", async () => {
    await workflow.hasFamily("The Smiths", "Alice");
    await workflow.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await workflow.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await workflow.member("Alice").addsChildWish("The Smiths", "Timmy", {
      title: "Wooden Train Set",
    });
    await workflow.member("Bob").addsGiftIdeaForChild("The Smiths", "Timmy", {
      title: "Space Encyclopedia",
    });
    await workflow
      .member("Bob")
      .claimsChildWish("The Smiths", "Timmy", "Wooden Train Set");
    await workflow
      .member("Bob")
      .claimsChildGiftIdea("The Smiths", "Timmy", "Space Encyclopedia");

    await workflow
      .managedChild("Timmy", "The Smiths")
      .expectsSurprisePrivacyPreserved(["Wooden Train Set"]);
  });

  it("updates a Guardian's open view in real time when Wishes or Gift Ideas change", async () => {
    await workflow.hasFamily("The Smiths", "Alice");
    await workflow.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await workflow.hasAdultMember("The Smiths", "Carol", { isAdmin: false });
    await workflow.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await workflow.hasGuardian("The Smiths", "Timmy", "Bob", "Alice");

    await workflow.member("Alice").viewsManagedChild("The Smiths", "Timmy");

    await workflow.member("Bob").addsChildWish("The Smiths", "Timmy", {
      title: "Scooter",
    });
    await workflow.member("Carol").addsGiftIdeaForChild("The Smiths", "Timmy", {
      title: "Safety Helmet",
    });

    await workflow
      .member("Alice")
      .expectsToSeeChildWish("The Smiths", "Timmy", "Scooter");
    await workflow
      .member("Alice")
      .expectsToSeeChildGiftIdea("The Smiths", "Timmy", "Safety Helmet");
  });
});
