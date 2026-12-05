/**
 * Layer 1: Executable Specification
 *
 * Feature: Family Member Invite Lifecycle
 *
 * As a Family Admin
 * I want to invite new members to my Family by email and track sent invitations
 *
 * As an eligible Invite recipient
 * I want to see and respond to invitations sent to my normalized email address
 * So that I can choose whether to join the Family
 */
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { createAcceptanceTestEnvironment } from "./harness/acceptanceHarness";
import { InviteLifecycleSubcutaneousDriver } from "./driver/InviteLifecycleSubcutaneousDriver";
import { InviteLifecycleDsl } from "./prototype/InviteLifecycleDsl";
import { cleanupModularFirestoreAdapters } from "../helpers/firestore";

describe("Family Member Invite Lifecycle", () => {
  let testEnv: RulesTestEnvironment;
  let driver: InviteLifecycleSubcutaneousDriver;
  let invites: InviteLifecycleDsl;

  beforeAll(async () => {
    testEnv = await createAcceptanceTestEnvironment("invite-lifecycle");
  });

  afterAll(async () => {
    await driver?.cleanup();
    await cleanupModularFirestoreAdapters(testEnv);
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await driver?.cleanup();
    await testEnv.clearFirestore();
    driver = new InviteLifecycleSubcutaneousDriver(testEnv);
    invites = new InviteLifecycleDsl(driver);
  });

  it("allows a Family Admin to create an email-addressed Invite and track its sent status", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    await invites.admin("Alice").sendsInvite("bob@example.com");

    await invites.admin("Alice").expectsSentInvite({
      email: "bob@example.com",
      familyName: "The Smiths",
      status: "Pending",
    });
  });

  it("delivers pending Invites regardless of email casing or surrounding whitespace", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    await invites.admin("Alice").sendsInvite("Bob@Example.COM");

    await invites.signInWithoutFamily("Bob", "  bob@example.com ");
    await invites.recipient("Bob").expectsPendingInviteFrom("The Smiths");
  });

  it("allows an eligible recipient to decline an active Invite, removing it from pending and marking it rejected", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    await invites.admin("Alice").sendsInvite("bob@example.com");

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites.recipient("Bob").rejectsInviteFrom("The Smiths");
    await invites.recipient("Bob").expectsNoPendingInvites();

    await invites.admin("Alice").refreshesInvites();
    await invites.admin("Alice").expectsSentInvite({
      email: "bob@example.com",
      status: "Rejected",
    });
  });

  it("joins the recipient to the intended Family and selects that Family upon accepting an active Invite", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    await invites.admin("Alice").sendsInvite("bob@example.com");

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites.recipient("Bob").expectsPendingInviteFrom("The Smiths");

    await invites.recipient("Bob").acceptsInviteFrom("The Smiths");

    await invites.recipient("Bob").expectsSelectedFamily("The Smiths");
    await invites.recipient("Bob").expectsFamilyMembership("The Smiths", {
      isAdmin: false,
    });
    await invites.recipient("Bob").expectsNoPendingInvites();

    await invites.admin("Alice").refreshesInvites();
    await invites.admin("Alice").expectsSentInvite({
      email: "bob@example.com",
      status: "Accepted",
    });
  });

  it("prevents an Invite from being accepted by a mismatched recipient email", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    const carolInviteId = await invites.seedInvite({
      familyName: "The Smiths",
      createdBy: "Alice",
      email: "carol@example.com",
      status: "pending",
    });

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites.recipient("Bob").expectsCannotAccept(carolInviteId);
  });

  it("prevents an expired Invite from being accepted", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    const expiredInviteId = await invites.seedInvite({
      familyName: "The Smiths",
      createdBy: "Alice",
      email: "bob@example.com",
      status: "expired",
    });

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites
      .recipient("Bob")
      .expectsCannotAccept(expiredInviteId, "This invite has expired.");
  });

  it("prevents a revoked Invite from being accepted", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    const revokedInviteId = await invites.seedInvite({
      familyName: "The Smiths",
      createdBy: "Alice",
      email: "bob@example.com",
      status: "revoked",
    });

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites
      .recipient("Bob")
      .expectsCannotAccept(revokedInviteId, "This invite has been revoked.");
  });

  it("prevents a rejected Invite from being accepted", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    const rejectedInviteId = await invites.seedInvite({
      familyName: "The Smiths",
      createdBy: "Alice",
      email: "bob@example.com",
      status: "rejected",
    });

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites
      .recipient("Bob")
      .expectsCannotAccept(
        rejectedInviteId,
        "This invite has already been rejected.",
      );
  });

  it("prevents an already accepted Invite from being accepted again", async () => {
    await invites.hasFamily("The Smiths", "Alice", "alice@example.com");
    const acceptedInviteId = await invites.seedInvite({
      familyName: "The Smiths",
      createdBy: "Alice",
      email: "bob@example.com",
      status: "accepted",
    });

    await invites.signInWithoutFamily("Bob", "bob@example.com");
    await invites
      .recipient("Bob")
      .expectsCannotAccept(
        acceptedInviteId,
        "This invite has already been accepted.",
      );
  });
});
