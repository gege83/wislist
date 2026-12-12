/**
 * Layer 1: Executable Specification
 *
 * Feature: Managed Child Profiles and Guardianship
 *
 * As an Admin or Guardian
 * I want to create a Managed Child Profile and manage its Guardians
 * So that a child without a login can be represented and cared for in the Family
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { ManagedChildGuardianshipSubcutaneousDriver } from "./driver/ManagedChildGuardianshipSubcutaneousDriver";
import { ManagedChildGuardianshipDsl } from "./prototype/ManagedChildGuardianshipDsl";

describe("Managed Child Profiles and Guardianship", () => {
  const driver = new ManagedChildGuardianshipSubcutaneousDriver();
  const guardianship = new ManagedChildGuardianshipDsl(driver);

  beforeAll(async () => {
    await driver.init();
  });

  afterAll(async () => {
    await driver.cleanup();
  });

  beforeEach(async () => {
    await driver.reset();
  });

  it("allows an Admin to create a Managed Child Profile and see it in the Family Member list", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");

    await guardianship
      .member("Alice")
      .createsManagedChildProfile("The Smiths", "Timmy");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsVisibleInMemberListTo("Alice");
    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice"], "Alice");
  });

  it("allows an Admin to assign another adult Family Member as a Guardian for a Managed Child Profile", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");

    await guardianship
      .member("Alice")
      .assignsGuardian("The Smiths", "Timmy", "Bob");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice", "Bob"], "Alice");
    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsCanManageWishesFor("Bob");
  });

  it("allows an existing Guardian to assign another adult Family Member as a Guardian", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await guardianship.hasAdultMember("The Smiths", "Carol", {
      isAdmin: false,
    });
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await guardianship
      .member("Alice")
      .assignsGuardian("The Smiths", "Timmy", "Bob");

    await guardianship
      .member("Bob")
      .assignsGuardian("The Smiths", "Timmy", "Carol");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice", "Bob", "Carol"], "Alice");
    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsCanManageWishesFor("Carol");
  });

  it("allows an Admin to remove a Guardian from a Managed Child Profile when another Guardian remains", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await guardianship
      .member("Alice")
      .assignsGuardian("The Smiths", "Timmy", "Bob");

    await guardianship
      .member("Alice")
      .removesGuardian("The Smiths", "Timmy", "Bob");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice"], "Alice");
    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsCannotManageWishesFor("Bob");
  });

  it("allows an existing Guardian to remove a Guardian from a Managed Child Profile when another Guardian remains", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await guardianship.hasAdultMember("The Smiths", "Carol", {
      isAdmin: false,
    });
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");
    await guardianship
      .member("Alice")
      .assignsGuardian("The Smiths", "Timmy", "Bob");
    await guardianship
      .member("Alice")
      .assignsGuardian("The Smiths", "Timmy", "Carol");

    await guardianship
      .member("Bob")
      .removesGuardian("The Smiths", "Timmy", "Carol");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice", "Bob"], "Alice");
    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsCannotManageWishesFor("Carol");
  });

  it("prevents removing the last Guardian from a Managed Child Profile", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");

    await guardianship
      .member("Alice")
      .cannotRemoveLastGuardian(
        "The Smiths",
        "Timmy",
        "Alice",
        "A child profile must have at least one guardian.",
      );

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice"], "Alice");
  });

  it("prevents a non-Admin, non-Guardian Family Member from assigning Guardians", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasAdultMember("The Smiths", "Bob", { isAdmin: false });
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");

    await guardianship
      .member("Bob")
      .cannotAssignGuardian("The Smiths", "Timmy", "Bob");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsGuardians(["Alice"], "Alice");
  });

  it("scopes a Managed Child Profile to its own Family", async () => {
    await guardianship.hasFamily("The Smiths", "Alice");
    await guardianship.hasFamily("The Joneses", "Charlie");
    await guardianship.hasManagedChildProfile("The Smiths", "Timmy", "Alice");

    await guardianship
      .managedChild("Timmy", "The Smiths")
      .expectsVisibleInMemberListTo("Alice");
    await guardianship
      .managedChild("Timmy", "The Joneses")
      .expectsNotInFamilyFor("Charlie");
  });
});
