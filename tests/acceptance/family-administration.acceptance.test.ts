/**
 * Layer 1: Executable Specification
 *
 * Feature: Family Administration
 *
 * As an Admin
 * I want to manage adult Family Member roles, memberships, and Family lifecycle safely
 * So that the Family stays organized and always retains at least one Admin
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { createAcceptanceTestEnvironment } from "./harness/acceptanceHarness";
import { FamilyAdministrationSubcutaneousDriver } from "./driver/FamilyAdministrationSubcutaneousDriver";
import { FamilyAdministrationDsl } from "./prototype/FamilyAdministrationDsl";
import { cleanupModularFirestoreAdapters } from "../helpers/firestore";

describe("Family Administration", () => {
  let testEnv: RulesTestEnvironment;
  let driver: FamilyAdministrationSubcutaneousDriver;
  let familyAdmin: FamilyAdministrationDsl;

  beforeAll(async () => {
    testEnv = await createAcceptanceTestEnvironment("family-administration");
  });

  afterAll(async () => {
    await driver?.cleanup();
    await cleanupModularFirestoreAdapters(testEnv);
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await driver?.cleanup();
    await testEnv.clearFirestore();
    driver = new FamilyAdministrationSubcutaneousDriver(testEnv);
    familyAdmin = new FamilyAdministrationDsl(driver);
  });

  it("allows an Admin to promote an adult Family Member to Admin", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");
    await familyAdmin.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await familyAdmin.admin("Alice").promotes("Bob");

    await familyAdmin
      .member("Bob")
      .expectsRoleInFamily(
        "The Smiths",
        { isAdmin: true, uiRoleLabel: "Administrator" },
        "Alice",
      );
  });

  it("allows an Admin to demote another Admin when another Admin remains", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");
    await familyAdmin.hasAdultMember("The Smiths", "Bob", { isAdmin: true });

    await familyAdmin.admin("Alice").demotes("Bob");

    await familyAdmin
      .member("Bob")
      .expectsRoleInFamily(
        "The Smiths",
        { isAdmin: false, uiRoleLabel: "Member" },
        "Alice",
      );
  });

  it("allows an Admin to remove another Family Member", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");
    await familyAdmin.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await familyAdmin.admin("Alice").removes("Bob");

    await familyAdmin
      .member("Bob")
      .expectsNotActiveInFamily("The Smiths", "Alice");
  });

  it("allows an adult Family Member to remove themselves when the Family retains an Admin", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");
    await familyAdmin.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await familyAdmin.member("Bob").removesThemselves();

    await familyAdmin.member("Bob").expectsNotActiveInFamily("The Smiths");
    await familyAdmin.member("Alice").expectsRoleInFamily("The Smiths", {
      isAdmin: true,
    });
  });

  it("rejects demoting the last Admin with understandable feedback", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");
    await familyAdmin.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await familyAdmin
      .admin("Alice")
      .cannotDemoteLastAdmin(
        "Alice",
        "Cannot demote the last admin. Families require at least one admin.",
      );

    await familyAdmin.member("Alice").expectsRoleInFamily("The Smiths", {
      isAdmin: true,
    });
  });

  it("rejects removing the last Admin with understandable feedback", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");
    await familyAdmin.hasAdultMember("The Smiths", "Bob", { isAdmin: false });

    await familyAdmin
      .admin("Alice")
      .cannotRemoveLastAdmin(
        "Alice",
        "Cannot remove the last admin from a family.",
      );

    await familyAdmin.member("Alice").expectsRoleInFamily("The Smiths", {
      isAdmin: true,
    });
  });

  it("allows an Admin to soft-delete a Family so it is no longer shown as active", async () => {
    await familyAdmin.hasFamily("The Smiths", "Alice");

    await familyAdmin.admin("Alice").softDeletesFamily();

    await familyAdmin.expectsFamilyNotActive("The Smiths", "Alice");
  });
});
