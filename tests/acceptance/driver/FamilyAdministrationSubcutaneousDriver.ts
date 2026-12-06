/** Layer 4: Concrete React and Firestore emulator driver for Family Administration. */
import React from "react";
import {
  fireEvent,
  render,
  waitFor,
  within,
  type BoundFunctions,
} from "@testing-library/react";
import { vi } from "vitest";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import type { User } from "firebase/auth";
import { App } from "../../../src/App";
import { FirebaseProvider } from "../../../src/context/FirebaseProvider";
import {
  AuthContext,
  type AuthContextValue,
} from "../../../src/context/authContext";
import { normalizeEmail } from "../../../src/lib/auth";
import { removeFamilyMember, toggleAdminRole } from "../../../src/lib/families";
import type { UserProfile } from "../../../src/types";
import {
  cleanupSessionContainers,
  createAcceptanceTestEnvironment,
  createSessionContainer,
} from "../harness/acceptanceHarness";
import {
  cleanupModularFirestoreAdapters,
  createModularFirestoreAdapter,
} from "../../helpers/firestore";
import type {
  FamilyActiveObservation,
  FamilyAdministrationDriver,
  LastAdminRejectionObservation,
  MemberAdministrationObservation,
} from "../prototype/FamilyAdministrationDriver";

interface MemberRecord {
  name: string;
  uid: string;
  email: string;
  profile: UserProfile;
}

interface SessionState extends MemberRecord {
  container: HTMLDivElement;
  db: Firestore;
  user: User;
  unmount: () => void;
  queries: BoundFunctions<typeof import("@testing-library/react")>;
}

export class FamilyAdministrationSubcutaneousDriver implements FamilyAdministrationDriver {
  private testEnv: RulesTestEnvironment | null = null;
  private readonly members = new Map<string, MemberRecord>();
  private readonly sessions = new Map<string, SessionState>();
  private readonly familyIds = new Map<string, string>();
  private activeFamilyName: string | null = null;

  private getTestEnv(): RulesTestEnvironment {
    if (!this.testEnv) {
      throw new Error(
        "Driver not initialized. Call init() before running tests.",
      );
    }
    return this.testEnv;
  }

  async init(): Promise<void> {
    this.testEnv = await createAcceptanceTestEnvironment(
      "family-administration",
    );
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
    this.members.clear();
    this.familyIds.clear();
    this.activeFamilyName = null;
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

  async createFamily(familyName: string, adminName: string): Promise<string> {
    const familyId = `fam-${familyName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`;
    const adminUid = this.getMemberUid(adminName);
    const email = `${adminUid}@example.com`;
    const now = new Date().toISOString();

    this.familyIds.set(familyName, familyId);
    this.activeFamilyName = familyName;

    const profile: UserProfile = {
      displayName: adminName,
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
        displayName: adminName,
        userId: adminUid,
        admin: true,
        createdAt: now,
        createdBy: adminUid,
        removedAt: null,
      });
      await setDoc(doc(adminDb, `users/${adminUid}`), profile);
    });

    this.members.set(adminName, {
      name: adminName,
      uid: adminUid,
      email,
      profile,
    });
    return familyId;
  }

  async addAdultMember(
    familyName: string,
    memberName: string,
    options?: { isAdmin?: boolean },
  ): Promise<void> {
    const familyId = this.getFamilyId(familyName);
    const uid = this.getMemberUid(memberName);
    const email = `${uid}@example.com`;
    const now = new Date().toISOString();
    const isAdmin = options?.isAdmin ?? false;

    const profile: UserProfile = {
      displayName: memberName,
      email,
      normalizedEmail: normalizeEmail(email),
      createdAt: now,
      lastSelectedFamilyId: familyId,
    };

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      if (isAdmin) {
        const familyRef = doc(adminDb, `families/${familyId}`);
        const familySnap = await getDoc(familyRef);
        const currentCount = (familySnap.data()?.adminCount as number) ?? 1;
        await setDoc(
          familyRef,
          { adminCount: currentCount + 1 },
          { merge: true },
        );
      }
      await setDoc(doc(adminDb, `families/${familyId}/members/${uid}`), {
        id: uid,
        kind: "adult",
        displayName: memberName,
        userId: uid,
        admin: isAdmin,
        createdAt: now,
        createdBy: uid,
        removedAt: null,
      });
      await setDoc(doc(adminDb, `users/${uid}`), profile);
    });

    this.members.set(memberName, {
      name: memberName,
      uid,
      email,
      profile,
    });
  }

  private async ensureSession(name: string): Promise<SessionState> {
    const existing = this.sessions.get(name);
    if (existing) {
      return existing;
    }

    const record = this.members.get(name);
    if (!record) {
      throw new Error(`Member "${name}" has not been registered`);
    }

    const container = createSessionContainer(name);
    const db = createModularFirestoreAdapter(this.getTestEnv(), record.uid, {
      email: record.email,
    });

    const user = {
      uid: record.uid,
      email: record.email,
      displayName: record.name,
    } as unknown as User;

    let currentProfile = record.profile;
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
        const snap = await getDoc(doc(db, "users", record.uid));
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

    const session: SessionState = {
      ...record,
      container,
      db,
      user,
      unmount: rendered.unmount,
      queries: rendered as unknown as BoundFunctions<
        typeof import("@testing-library/react")
      >,
    };
    this.sessions.set(name, session);

    await waitFor(() => {
      const loadingSpinner = container.querySelector(".loading-screen");
      if (loadingSpinner) {
        throw new Error("App is still loading");
      }
      const shell =
        container.querySelector(".app-shell") ||
        container.querySelector(".setup-card");
      if (!shell) {
        throw new Error("App shell did not render");
      }
    });

    return session;
  }

  private async openSettingsDialog(
    session: SessionState,
  ): Promise<HTMLElement> {
    const existingDialog = session.container.querySelector("[role='dialog']");
    if (existingDialog) {
      return existingDialog as HTMLElement;
    }

    const settingsBtn = await session.queries.findByRole("button", {
      name: "Settings",
    });
    fireEvent.click(settingsBtn);

    await waitFor(() => {
      const dialog = session.container.querySelector("[role='dialog']");
      if (!dialog) {
        throw new Error("Family settings dialog did not open");
      }
    });

    return session.container.querySelector("[role='dialog']") as HTMLElement;
  }

  private async closeSettingsDialog(session: SessionState): Promise<void> {
    const closeBtn = session.container.querySelector(
      ".modal-close",
    ) as HTMLButtonElement | null;
    if (closeBtn) {
      fireEvent.click(closeBtn);
    }
  }

  private findMemberRowInDialog(
    dialog: HTMLElement,
    memberName: string,
  ): HTMLElement {
    const strongElements = Array.from(dialog.querySelectorAll("strong"));
    const matchingStrong = strongElements.find(
      (el) => el.textContent?.trim() === memberName,
    );
    const row = matchingStrong?.closest("div")?.parentElement;
    if (!row) {
      throw new Error(
        `Member row for "${memberName}" not found in Family settings dialog`,
      );
    }
    return row;
  }

  async promoteMemberToAdmin(
    actingAdmin: string,
    targetMember: string,
  ): Promise<void> {
    const session = await this.ensureSession(actingAdmin);
    const dialog = await this.openSettingsDialog(session);
    const row = this.findMemberRowInDialog(dialog, targetMember);

    const makeAdminBtn = within(row).getByRole("button", {
      name: "Make admin",
    });
    fireEvent.click(makeAdminBtn);

    await waitFor(() => {
      const updatedRow = this.findMemberRowInDialog(dialog, targetMember);
      if (!within(updatedRow).queryByText("Administrator")) {
        throw new Error(`${targetMember} was not promoted to Administrator`);
      }
    });
  }

  async demoteAdmin(actingAdmin: string, targetMember: string): Promise<void> {
    const session = await this.ensureSession(actingAdmin);
    const dialog = await this.openSettingsDialog(session);
    const row = this.findMemberRowInDialog(dialog, targetMember);

    const demoteBtn = within(row).getByRole("button", {
      name: "Demote",
    });
    fireEvent.click(demoteBtn);

    await waitFor(() => {
      const updatedRow = this.findMemberRowInDialog(dialog, targetMember);
      if (!within(updatedRow).queryByText("Member")) {
        throw new Error(`${targetMember} was not demoted to Member`);
      }
    });
  }

  async removeMember(actingAdmin: string, targetMember: string): Promise<void> {
    const session = await this.ensureSession(actingAdmin);
    const dialog = await this.openSettingsDialog(session);
    const row = this.findMemberRowInDialog(dialog, targetMember);

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      const removeBtn = within(row).getByRole("button", {
        name: "Remove from family",
      });
      fireEvent.click(removeBtn);

      await waitFor(() => {
        const strongElements = Array.from(dialog.querySelectorAll("strong"));
        const stillPresent = strongElements.some(
          (el) => el.textContent?.trim() === targetMember,
        );
        if (stillPresent) {
          throw new Error(`${targetMember} is still listed in Family settings`);
        }
      });
    } finally {
      confirmSpy.mockRestore();
    }
  }

  async selfRemoveFromFamily(memberName: string): Promise<void> {
    const session = await this.ensureSession(memberName);
    const settingsBtn = session.queries.queryByRole("button", {
      name: "Settings",
    });
    if (settingsBtn) {
      await this.removeMember(memberName, memberName);
      return;
    }

    const familyName = this.activeFamilyName;
    if (!familyName) {
      throw new Error("No active family");
    }
    const familyId = this.getFamilyId(familyName);
    await removeFamilyMember(familyId, session.uid, session.user, session.db);
  }

  async attemptDemoteLastAdmin(
    actingAdmin: string,
    targetMember: string,
  ): Promise<LastAdminRejectionObservation> {
    const session = await this.ensureSession(actingAdmin);
    const dialog = await this.openSettingsDialog(session);
    const row = this.findMemberRowInDialog(dialog, targetMember);

    const demoteBtn = within(row).getByRole("button", {
      name: "Demote",
    }) as HTMLButtonElement;
    const uiDisabled = demoteBtn.disabled;
    const uiReason = demoteBtn.getAttribute("title") ?? undefined;
    await this.closeSettingsDialog(session);

    const familyId = this.getFamilyId(this.activeFamilyName!);
    const targetUid = this.getMemberUid(targetMember);
    let error: string | undefined;
    try {
      await toggleAdminRole(
        familyId,
        targetUid,
        false,
        session.user,
        session.db,
      );
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }

    return { uiDisabled, uiReason, error };
  }

  async attemptRemoveLastAdmin(
    actingAdmin: string,
    targetMember: string,
  ): Promise<LastAdminRejectionObservation> {
    const session = await this.ensureSession(actingAdmin);
    const dialog = await this.openSettingsDialog(session);
    const row = this.findMemberRowInDialog(dialog, targetMember);

    const removeBtn = within(row).getByRole("button", {
      name: "Remove from family",
    }) as HTMLButtonElement;
    const uiDisabled = removeBtn.disabled;
    const uiReason = removeBtn.getAttribute("title") ?? undefined;
    await this.closeSettingsDialog(session);

    const familyId = this.getFamilyId(this.activeFamilyName!);
    const targetUid = this.getMemberUid(targetMember);
    let error: string | undefined;
    try {
      await removeFamilyMember(familyId, targetUid, session.user, session.db);
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }

    return { uiDisabled, uiReason, error };
  }

  async softDeleteFamily(actingAdmin: string): Promise<void> {
    const session = await this.ensureSession(actingAdmin);
    const dialog = await this.openSettingsDialog(session);

    const deleteBtn = within(dialog).getByRole("button", {
      name: "Delete family",
    });
    fireEvent.click(deleteBtn);

    const confirmBtn = await within(dialog).findByRole("button", {
      name: "Confirm delete family",
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      const setupCard = session.container.querySelector(".setup-card");
      if (!setupCard) {
        throw new Error(
          "App did not transition away from deleted Family to setup screen",
        );
      }
    });
  }

  async getMemberState(
    familyName: string,
    memberName: string,
    observerName?: string,
  ): Promise<MemberAdministrationObservation> {
    const familyId = this.getFamilyId(familyName);
    const targetUid = this.getMemberUid(memberName);

    let uiRoleLabel: string | undefined;
    if (observerName) {
      const observerSession = await this.ensureSession(observerName);
      const dialog = observerSession.container.querySelector("[role='dialog']");
      if (dialog) {
        const strongElements = Array.from(dialog.querySelectorAll("strong"));
        const matchingStrong = strongElements.find(
          (el) => el.textContent?.trim() === memberName,
        );
        const row = matchingStrong?.closest("div")?.parentElement;
        uiRoleLabel = row?.querySelector("p")?.textContent?.trim();
      }
    }

    let isActiveMember = false;
    let isAdmin = false;

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      const snap = await getDoc(
        doc(adminDb, `families/${familyId}/members/${targetUid}`),
      );
      if (snap.exists()) {
        const data = snap.data();
        isActiveMember = data.removedAt == null;
        isAdmin = data.admin === true;
      }
    });

    return { isActiveMember, isAdmin, uiRoleLabel };
  }

  async getFamilyActiveState(
    familyName: string,
    observerName: string,
  ): Promise<FamilyActiveObservation> {
    const familyId = this.getFamilyId(familyName);
    const session = await this.ensureSession(observerName);

    const isShownAsActive = Boolean(
      session.container.querySelector(".app-shell") &&
      session.queries.queryByText(familyName),
    );

    let isSoftDeleted = false;
    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      const snap = await getDoc(doc(adminDb, `families/${familyId}`));
      isSoftDeleted = Boolean(snap.exists() && snap.data()?.deletedAt != null);
    });

    return { isShownAsActive, isSoftDeleted };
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
