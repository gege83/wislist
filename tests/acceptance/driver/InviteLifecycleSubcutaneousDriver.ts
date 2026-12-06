/** Layer 4: Concrete React and Firestore emulator driver for Invite Lifecycle. */
import React from "react";
import {
  fireEvent,
  render,
  waitFor,
  within,
  queries,
  type BoundFunctions,
} from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import type { Firestore } from "firebase/firestore";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import type { User } from "firebase/auth";
import { App } from "../../../src/App";
import { FirebaseProvider } from "../../../src/context/FirebaseProvider";
import {
  AuthContext,
  type AuthContextValue,
} from "../../../src/context/authContext";
import type { Invite, UserProfile } from "../../../src/types";
import { normalizeEmail } from "../../../src/lib/auth";
import { acceptInvite } from "../../../src/lib/families";
import {
  createAcceptanceTestEnvironment,
  createSessionContainer,
  cleanupSessionContainers,
} from "../harness/acceptanceHarness";
import {
  cleanupModularFirestoreAdapters,
  createModularFirestoreAdapter,
} from "../../helpers/firestore";
import type {
  FamilyMembershipObservation,
  InviteLifecycleDriver,
  PendingInviteObservation,
  SeedInviteParams,
  SentInviteObservation,
} from "../prototype/InviteLifecycleDriver";

interface SessionState {
  name: string;
  uid: string;
  email: string;
  container: HTMLDivElement;
  db: Firestore;
  user: User;
  profile: UserProfile;
  unmount: () => void;
  queries: BoundFunctions<typeof queries>;
}

export class InviteLifecycleSubcutaneousDriver implements InviteLifecycleDriver {
  private testEnv: RulesTestEnvironment | null = null;
  private readonly sessions = new Map<string, SessionState>();
  private readonly familyIds = new Map<string, string>();

  private getTestEnv(): RulesTestEnvironment {
    if (!this.testEnv) {
      throw new Error(
        "Driver not initialized. Call init() before running tests.",
      );
    }
    return this.testEnv;
  }

  async init(): Promise<void> {
    this.testEnv = await createAcceptanceTestEnvironment("invite-lifecycle");
  }

  async reset(): Promise<void> {
    for (const session of this.sessions.values()) {
      try {
        session.unmount();
      } catch {
        // ignore unmount errors
      }
    }
    this.sessions.clear();
    this.familyIds.clear();
    cleanupSessionContainers();
    if (this.testEnv) {
      await this.testEnv.clearFirestore();
    }
  }

  private getMemberUid(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]/g, "-");
  }

  private getFamilyId(familyName: string): string {
    const id = this.familyIds.get(familyName);
    if (!id) {
      throw new Error(`Unknown family "${familyName}"`);
    }
    return id;
  }

  async createFamily(
    familyName: string,
    adminMemberName: string,
    adminEmail?: string,
  ): Promise<string> {
    const familyId = `fam-${familyName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`;
    const adminUid = this.getMemberUid(adminMemberName);
    const email = adminEmail || `${adminUid}@example.com`;
    const now = new Date().toISOString();

    this.familyIds.set(familyName, familyId);

    const profile: UserProfile = {
      displayName: adminMemberName,
      email,
      normalizedEmail: normalizeEmail(email),
      createdAt: now,
      lastSelectedFamilyId: familyId,
    };

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, `families/${familyId}`), {
        name: familyName,
        createdBy: adminUid,
        createdAt: now,
        deletedAt: null,
        adminCount: 1,
      });
      await setDoc(doc(adminDb, `families/${familyId}/members/${adminUid}`), {
        id: adminUid,
        kind: "adult",
        displayName: adminMemberName,
        userId: adminUid,
        admin: true,
        createdAt: now,
        createdBy: adminUid,
        removedAt: null,
      });
      await setDoc(doc(adminDb, `users/${adminUid}`), profile);
    });

    await this.mountSession(adminMemberName, adminUid, email, profile);
    return familyId;
  }

  async signInWithoutFamily(memberName: string, email: string): Promise<void> {
    const uid = this.getMemberUid(memberName);
    const now = new Date().toISOString();

    const profile: UserProfile = {
      displayName: memberName,
      email,
      normalizedEmail: normalizeEmail(email),
      createdAt: now,
      lastSelectedFamilyId: null,
    };

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, `users/${uid}`), profile);
    });

    await this.mountSession(memberName, uid, email, profile);
  }

  private async mountSession(
    name: string,
    uid: string,
    email: string,
    initialProfile: UserProfile,
  ): Promise<SessionState> {
    let session = this.sessions.get(name);
    if (session) {
      session.unmount();
      session.container.remove();
      this.sessions.delete(name);
    }

    const container = createSessionContainer(name);
    const db = createModularFirestoreAdapter(this.getTestEnv(), uid, {
      email: email.trim(),
    });

    const user = {
      uid,
      email,
      displayName: name,
    } as unknown as User;

    let currentProfile = initialProfile;
    const authValue: AuthContextValue = {
      user,
      get profile() {
        return currentProfile;
      },
      loading: false,
      signInWithGoogle: async () => {},
      signInWithEmail: async () => {},
      signUpWithEmail: async () => {},
      signOut: async () => {},
      updateProfile: async () => {},
      refreshProfile: async () => {
        const snap = await getDoc(doc(db, "users", uid));
        if (snap.exists()) {
          currentProfile = snap.data() as UserProfile;
        }
      },
    };

    const rendered = render(
      React.createElement(
        FirebaseProvider,
        { db, children: null },
        React.createElement(
          AuthContext.Provider,
          { value: authValue },
          React.createElement(App, null),
        ),
      ),
      { container },
    );

    session = {
      name,
      uid,
      email,
      container,
      db,
      user,
      get profile() {
        return currentProfile;
      },
      unmount: rendered.unmount,
      queries: within(container),
    };

    this.sessions.set(name, session);

    // Wait for App to finish initial loading
    await waitFor(() => {
      const isLoading = container.querySelector(".loading-container");
      if (isLoading) throw new Error("App is still loading");
    });

    return session;
  }

  private getSession(name: string): SessionState {
    const session = this.sessions.get(name);
    if (!session) {
      throw new Error(`Session for "${name}" has not been started`);
    }
    return session;
  }

  async sendInvite(adminMemberName: string, toEmail: string): Promise<void> {
    const session = this.getSession(adminMemberName);

    // Find the invite button on the family view
    const inviteButton = session.queries.getByRole("button", {
      name: "Invite",
    });
    fireEvent.click(inviteButton);

    // Fill in the email input inside the dialog
    await waitFor(() => {
      const dialog = session.container.querySelector("[role='dialog']");
      if (!dialog) throw new Error("Invite dialog is not open");
    });

    const emailInput = session.container.querySelector(
      "#invite-email-input",
    ) as HTMLInputElement;
    if (!emailInput) {
      throw new Error("Invite email input not found");
    }

    fireEvent.change(emailInput, { target: { value: toEmail } });

    const sendButton = session.queries.getByRole("button", {
      name: "Send invite",
    });
    fireEvent.click(sendButton);

    // Wait for the success state
    await waitFor(() => {
      const success = session.container.querySelector("[role='status']");
      if (!success) throw new Error("Invite was not confirmed sent");
    });

    // Close the dialog
    const closeBtn = session.container.querySelector(
      ".modal-close",
    ) as HTMLButtonElement | null;
    if (closeBtn) {
      fireEvent.click(closeBtn);
    }
  }

  async getSentInvites(
    adminMemberName: string,
  ): Promise<SentInviteObservation[]> {
    const session = this.getSession(adminMemberName);

    // Navigate to the Invitations view if not already there
    const invitationsNavBtn = session.queries.getByRole("button", {
      name: "Invitations",
    });
    fireEvent.click(invitationsNavBtn);

    await waitFor(() => {
      const sentSection = session.container.querySelector(
        ".sent-invites-section",
      );
      if (!sentSection) throw new Error("Sent invites section not visible");
      const refreshBtn = sentSection.querySelector(
        ".btn-primary",
      ) as HTMLButtonElement | null;
      if (refreshBtn?.disabled) {
        throw new Error("Still loading sent invites");
      }
    });

    const table = session.container.querySelector("table.sent-invites-table");
    if (!table) {
      return [];
    }

    const rows = Array.from(table.querySelectorAll("tbody tr"));
    return rows.map((row) => {
      const cells = row.querySelectorAll("td");
      return {
        id: row.getAttribute("key") ?? "",
        email: cells[0]?.textContent?.trim() ?? "",
        familyName: cells[1]?.textContent?.trim() ?? "",
        status: cells[2]?.textContent?.trim() ?? "",
        expiresAt: cells[3]?.textContent?.trim() ?? "",
      };
    });
  }

  async getPendingInvites(
    memberName: string,
  ): Promise<PendingInviteObservation[]> {
    const session = this.getSession(memberName);

    // Bob may be in FamilySetupScreen or in InvitationsScreen
    const isSetupScreen = session.container.querySelector(".setup-card");
    if (isSetupScreen) {
      // Ensure "I have an invite" tab is selected
      const inviteTab = session.queries.queryByRole("button", {
        name: "I have an invite",
      });
      if (inviteTab && !inviteTab.classList.contains("active")) {
        fireEvent.click(inviteTab);
      }

      await waitFor(() => {
        const results = session.container.querySelector(".invite-results");
        if (!results) {
          throw new Error("Still loading invites");
        }
      });

      const items = Array.from(
        session.container.querySelectorAll(".invite-results .invite-item"),
      );
      return items.map((item) => {
        const familyLabel = item.querySelector(".invite-family-label");
        const expiresLabel = item.querySelector(".invite-expires");
        return {
          id: item.getAttribute("key") ?? "",
          email: session.profile.email,
          familyName: familyLabel?.textContent?.trim().replace(/ Family$/, ""),
          expiresAt: expiresLabel?.textContent?.trim(),
        };
      });
    }

    // Otherwise, check InvitationsScreen
    const inviteItems = Array.from(
      session.container.querySelectorAll(".claims-screen .invite-item"),
    );
    return inviteItems.map((item) => {
      const headerSpan = item.querySelector("span");
      const sentToP = item.querySelector("p");
      return {
        id: item.getAttribute("key") ?? "",
        email: sentToP?.textContent?.replace("Sent to: ", "").trim() ?? "",
        familyName: headerSpan?.textContent?.trim(),
      };
    });
  }

  async acceptInvite(memberName: string, familyName: string): Promise<void> {
    const session = this.getSession(memberName);

    const isSetupScreen = session.container.querySelector(".setup-card");
    if (isSetupScreen) {
      const items = Array.from(
        session.container.querySelectorAll(".invite-results .invite-item"),
      );
      const targetItem = items.find((item) =>
        item
          .querySelector(".invite-family-label")
          ?.textContent?.includes(familyName),
      );
      if (!targetItem) {
        throw new Error(
          `Pending invite for family "${familyName}" not found in setup screen`,
        );
      }

      const acceptBtn = within(targetItem as HTMLElement).getByRole("button", {
        name: "Accept",
      });
      fireEvent.click(acceptBtn);

      // Wait for FamilySetupScreen to transition to main app shell
      await waitFor(() => {
        const appShell = session.container.querySelector(".app-shell");
        if (!appShell) {
          throw new Error("App did not transition to family view after accept");
        }
      });
      return;
    }

    // InvitationsScreen in App
    const items = Array.from(
      session.container.querySelectorAll(".claims-screen .invite-item"),
    );
    const targetItem = items.find((item) =>
      item.textContent?.includes(familyName),
    );
    if (!targetItem) {
      throw new Error(
        `Pending invite for family "${familyName}" not found in invitations screen`,
      );
    }

    const acceptBtn = within(targetItem as HTMLElement).getByRole("button", {
      name: "Accept & join",
    });
    fireEvent.click(acceptBtn);

    await waitFor(() => {
      const familyView = session.container.querySelector(".family-view");
      if (!familyView) {
        throw new Error("App did not navigate to family view after accept");
      }
    });
  }

  async rejectInvite(memberName: string, familyName: string): Promise<void> {
    const session = this.getSession(memberName);

    const isSetupScreen = session.container.querySelector(".setup-card");
    if (isSetupScreen) {
      const inviteTab = session.queries.queryByRole("button", {
        name: "I have an invite",
      });
      if (inviteTab && !inviteTab.classList.contains("active")) {
        fireEvent.click(inviteTab);
      }

      await waitFor(() => {
        const results = session.container.querySelector(".invite-results");
        if (!results) {
          throw new Error("Still loading invites");
        }
      });

      const items = Array.from(
        session.container.querySelectorAll(".invite-results .invite-item"),
      );
      const targetItem = items.find((item) =>
        item
          .querySelector(".invite-family-label")
          ?.textContent?.includes(familyName),
      );
      if (!targetItem) {
        throw new Error(
          `Pending invite for family "${familyName}" not found in setup screen`,
        );
      }

      const declineBtn = within(targetItem as HTMLElement).getByRole("button", {
        name: "Decline",
      });
      fireEvent.click(declineBtn);

      await waitFor(() => {
        const confirmBtn = within(targetItem as HTMLElement).getByRole(
          "button",
          {
            name: "Yes, decline",
          },
        );
        fireEvent.click(confirmBtn);
      });

      // The item should disappear immediately without page refresh
      await waitFor(() => {
        const remaining = Array.from(
          session.container.querySelectorAll(".invite-results .invite-item"),
        );
        const stillThere = remaining.some((it) =>
          it
            .querySelector(".invite-family-label")
            ?.textContent?.includes(familyName),
        );
        if (stillThere) throw new Error("Invite item is still displayed");
      });
      return;
    }

    // InvitationsScreen in App
    const items = Array.from(
      session.container.querySelectorAll(".claims-screen .invite-item"),
    );
    const targetItem = items.find((item) =>
      item.textContent?.includes(familyName),
    );
    if (!targetItem) {
      throw new Error(
        `Pending invite for family "${familyName}" not found in invitations screen`,
      );
    }

    const declineBtn = within(targetItem as HTMLElement).getByRole("button", {
      name: "Decline",
    });
    fireEvent.click(declineBtn);

    // Confirm decline
    await waitFor(() => {
      const confirmBtn = within(targetItem as HTMLElement).getByRole("button", {
        name: "Yes, decline",
      });
      fireEvent.click(confirmBtn);
    });

    await waitFor(() => {
      const remaining = Array.from(
        session.container.querySelectorAll(".claims-screen .invite-item"),
      );
      const stillThere = remaining.some((it) =>
        it.textContent?.includes(familyName),
      );
      if (stillThere) throw new Error("Invite item is still displayed");
    });
  }

  async refreshInvites(memberName: string): Promise<void> {
    const session = this.getSession(memberName);
    if (!session.container.querySelector(".sent-invites-section")) {
      const invitationsNavBtn = session.queries.getByRole("button", {
        name: "Invitations",
      });
      fireEvent.click(invitationsNavBtn);
      await waitFor(() => {
        if (!session.container.querySelector(".sent-invites-section")) {
          throw new Error("Sent invites section not visible");
        }
      });
    }

    const refreshBtn = session.container.querySelector(
      ".sent-invites-section .btn-primary",
    ) as HTMLButtonElement | null;
    if (!refreshBtn) {
      throw new Error("Refresh button not found in sent invites section");
    }
    fireEvent.click(refreshBtn);
    await waitFor(() => {
      if (refreshBtn.disabled) throw new Error("Refresh is still in progress");
    });
  }

  async getSelectedFamily(memberName: string): Promise<string | null> {
    const session = this.getSession(memberName);
    const snap = await getDoc(doc(session.db, "users", session.uid));
    const selectedFamilyId = snap.data()?.lastSelectedFamilyId;
    if (!selectedFamilyId) return null;

    const familySnap = await getDoc(
      doc(session.db, "families", selectedFamilyId),
    );
    return familySnap.data()?.name ?? null;
  }

  async getFamilyMembership(
    familyName: string,
    memberName: string,
  ): Promise<FamilyMembershipObservation> {
    const familyId = this.getFamilyId(familyName);
    const memberUid = this.getMemberUid(memberName);
    const session = this.sessions.values().next().value as
      SessionState | undefined;
    const db = session?.db;
    if (!db) throw new Error("No active session to query membership");

    const memberSnap = await getDoc(
      doc(db, `families/${familyId}/members/${memberUid}`),
    );

    if (!memberSnap.exists()) {
      return { isMember: false, isAdmin: false };
    }

    const data = memberSnap.data();
    return {
      isMember: data.removedAt == null,
      isAdmin: data.admin === true,
      joinedByInviteId: data.joinedByInviteId ?? null,
    };
  }

  async seedInvite(params: SeedInviteParams): Promise<string> {
    const familyId = this.getFamilyId(params.familyName);
    const creatorUid = this.getMemberUid(params.createdByMember);
    const inviteId = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date();

    const isExpired = params.status === "expired";
    const expiresAt = isExpired
      ? new Date(now.getTime() - 3600 * 1000).toISOString()
      : new Date(now.getTime() + 2 * 24 * 3600 * 1000).toISOString();

    const inviteData: Invite = {
      id: inviteId,
      familyId,
      familyName: params.familyName,
      email: params.email.trim(),
      normalizedEmail: normalizeEmail(params.email),
      createdBy: creatorUid,
      createdAt: now.toISOString(),
      expiresAt,
      expiresAtTimestamp: Timestamp.fromDate(new Date(expiresAt)),
      acceptedAt: params.status === "accepted" ? now.toISOString() : null,
      acceptedBy: params.status === "accepted" ? creatorUid : null,
      revokedAt: params.status === "revoked" ? now.toISOString() : null,
      rejectedAt: params.status === "rejected" ? now.toISOString() : null,
      rejectedBy: params.status === "rejected" ? creatorUid : null,
    };

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, "invites", inviteId), inviteData);
    });

    return inviteId;
  }

  async attemptAcceptInvite(
    memberName: string,
    inviteId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const session = this.getSession(memberName);
    try {
      await acceptInvite(inviteId, session.user, session.profile, session.db);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async cleanup(): Promise<void> {
    await this.reset();
    if (this.testEnv) {
      await cleanupModularFirestoreAdapters(this.testEnv);
      await this.testEnv.cleanup();
      this.testEnv = null;
    }
  }
}
