/** Layer 2: Invite lifecycle domain DSL. */
import { expect } from "vitest";
import type { InviteLifecycleDriver } from "./InviteLifecycleDriver";

export class InviteLifecycleDsl {
  constructor(private readonly driver: InviteLifecycleDriver) {}

  async hasFamily(
    familyName: string,
    adminName: string,
    adminEmail?: string,
  ): Promise<void> {
    await this.driver.createFamily(familyName, adminName, adminEmail);
  }

  async signInWithoutFamily(memberName: string, email: string): Promise<void> {
    await this.driver.signInWithoutFamily(memberName, email);
  }

  async seedInvite(params: {
    familyName: string;
    createdBy: string;
    email: string;
    status?: "pending" | "expired" | "revoked" | "rejected" | "accepted";
  }): Promise<string> {
    return await this.driver.seedInvite({
      familyName: params.familyName,
      createdByMember: params.createdBy,
      email: params.email,
      status: params.status,
    });
  }

  admin(adminName: string) {
    return {
      sendsInvite: async (toEmail: string): Promise<void> => {
        await this.driver.sendInvite(adminName, toEmail);
      },
      refreshesInvites: async (): Promise<void> => {
        await this.driver.refreshInvites(adminName);
      },
      expectsSentInvite: async (expected: {
        email: string;
        familyName?: string;
        status: string;
      }): Promise<void> => {
        const sent = await this.driver.getSentInvites(adminName);
        const match = sent.find(
          (inv) =>
            inv.email.trim().toLowerCase() ===
            expected.email.trim().toLowerCase(),
        );
        expect(match).toBeDefined();
        expect(match!.status).toBe(expected.status);
        if (expected.familyName) {
          expect(match!.familyName).toBe(expected.familyName);
        }
      },
    };
  }

  recipient(recipientName: string) {
    return {
      expectsPendingInviteFrom: async (familyName: string): Promise<void> => {
        const pending = await this.driver.getPendingInvites(recipientName);
        const match = pending.find((inv) => inv.familyName === familyName);
        expect(match).toBeDefined();
      },
      expectsNoPendingInvites: async (): Promise<void> => {
        const pending = await this.driver.getPendingInvites(recipientName);
        expect(pending).toHaveLength(0);
      },
      acceptsInviteFrom: async (familyName: string): Promise<void> => {
        await this.driver.acceptInvite(recipientName, familyName);
      },
      rejectsInviteFrom: async (familyName: string): Promise<void> => {
        await this.driver.rejectInvite(recipientName, familyName);
      },
      expectsSelectedFamily: async (
        expectedFamilyName: string,
      ): Promise<void> => {
        const selected = await this.driver.getSelectedFamily(recipientName);
        expect(selected).toBe(expectedFamilyName);
      },
      expectsFamilyMembership: async (
        familyName: string,
        expected: { isAdmin?: boolean },
      ): Promise<void> => {
        const membership = await this.driver.getFamilyMembership(
          familyName,
          recipientName,
        );
        expect(membership.isMember).toBe(true);
        if (expected.isAdmin !== undefined) {
          expect(membership.isAdmin).toBe(expected.isAdmin);
        }
      },
      expectsCannotAccept: async (
        inviteId: string,
        expectedError?: string,
      ): Promise<void> => {
        const result = await this.driver.attemptAcceptInvite(
          recipientName,
          inviteId,
        );
        expect(result.success).toBe(false);
        if (expectedError && result.error) {
          expect(result.error).toContain(expectedError);
        }
      },
    };
  }
}
