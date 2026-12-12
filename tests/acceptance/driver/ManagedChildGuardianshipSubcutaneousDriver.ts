/** Layer 4: Concrete React and Firestore emulator driver for Managed Child Guardianship. */
import React from "react";
import {
  fireEvent,
  render,
  waitFor,
  within,
  type BoundFunctions,
} from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { App } from "../../../src/App";
import { FirebaseProvider } from "../../../src/context/FirebaseProvider";
import {
  AuthContext,
  type AuthContextValue,
} from "../../../src/context/authContext";
import { normalizeEmail } from "../../../src/lib/auth";
import { updateChildGuardians } from "../../../src/lib/families";
import type { FamilyMember, UserProfile } from "../../../src/types";
import {
  AcceptanceEmulatorEnvironment,
  cleanupSessionContainers,
  createSessionContainer,
} from "../harness/acceptanceHarness";
import { createModularFirestoreAdapter } from "../../helpers/firestore";
import type {
  ChildProfileObservation,
  GuardianRejectionObservation,
  ManagedChildGuardianshipDriver,
} from "../prototype/ManagedChildGuardianshipDriver";

interface MemberRecord {
  name: string;
  uid: string;
  email: string;
  familyId: string;
  isAdmin: boolean;
  profile: UserProfile;
}

interface SessionState extends MemberRecord {
  container: HTMLDivElement;
  db: Firestore;
  user: User;
  unmount: () => void;
  queries: BoundFunctions<typeof import("@testing-library/react")>;
}

export class ManagedChildGuardianshipSubcutaneousDriver implements ManagedChildGuardianshipDriver {
  private readonly emulator = new AcceptanceEmulatorEnvironment(
    "managed-child-guardianship",
  );
  private readonly members = new Map<string, MemberRecord>();
  private readonly sessions = new Map<string, SessionState>();
  private readonly familyIds = new Map<string, string>();

  private getTestEnv(): RulesTestEnvironment {
    return this.emulator.getTestEnv();
  }

  async init(): Promise<void> {
    await this.emulator.init();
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
    cleanupSessionContainers();
    await this.emulator.clearFirestore();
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

  private getMemberRecord(name: string): MemberRecord {
    const record = this.members.get(name);
    if (!record) {
      throw new Error(`Member "${name}" has not been registered`);
    }
    return record;
  }

  async createFamily(familyName: string, adminName: string): Promise<void> {
    const familyId = `fam-${familyName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`;
    const adminUid = this.getMemberUid(adminName);
    const email = `${adminUid}@example.com`;
    const now = new Date().toISOString();

    this.familyIds.set(familyName, familyId);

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
      familyId,
      isAdmin: true,
      profile,
    });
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
      familyId,
      isAdmin,
      profile,
    });
  }

  private async openFreshSession(name: string): Promise<SessionState> {
    const existing = this.sessions.get(name);
    if (existing) {
      try {
        existing.unmount();
      } catch {
        // ignore unmount errors
      }
      existing.container.remove();
      this.sessions.delete(name);
    }

    const record = this.getMemberRecord(name);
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
      const setupCard = container.querySelector(".setup-card");
      const memberRow = container.querySelector(".member-list .member-row");
      if (!setupCard && !memberRow) {
        throw new Error("App shell did not finish loading members");
      }
    });

    return session;
  }

  private async ensureSession(name: string): Promise<SessionState> {
    const existing = this.sessions.get(name);
    if (existing) {
      return existing;
    }
    return this.openFreshSession(name);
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
    const dialog = session.container.querySelector("[role='dialog']");
    if (!dialog) return;

    const closeBtn = within(dialog as HTMLElement).getByRole("button", {
      name: "Close",
    });
    fireEvent.click(closeBtn);

    await waitFor(() => {
      if (session.container.querySelector("[role='dialog']")) {
        throw new Error("Settings dialog did not close");
      }
    });
  }

  private findChildCardInDialog(
    dialog: HTMLElement,
    childName: string,
  ): HTMLElement {
    const strongElements = Array.from(dialog.querySelectorAll("strong"));
    const matchingStrong = strongElements.find(
      (el) => el.textContent?.trim() === childName,
    );
    const card = matchingStrong?.closest("div")?.parentElement?.parentElement;
    if (!card) {
      throw new Error(
        `Could not find managed child "${childName}" in settings dialog`,
      );
    }
    return card as HTMLElement;
  }

  private async findChildMemberDoc(
    familyId: string,
    childName: string,
  ): Promise<FamilyMember | null> {
    let found: FamilyMember | null = null;
    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      const snap = await getDocs(
        collection(adminDb, `families/${familyId}/members`),
      );
      for (const d of snap.docs) {
        const data = d.data() as FamilyMember;
        if (
          data.kind === "managedChild" &&
          data.displayName === childName &&
          data.removedAt == null
        ) {
          found = { ...data, id: d.id };
          break;
        }
      }
    });
    return found;
  }

  async createManagedChildProfile(
    actingMember: string,
    familyName: string,
    childName: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.openFreshSession(actingMember);

    const addChildBtn = await session.queries.findByRole("button", {
      name: "Add child",
    });
    fireEvent.click(addChildBtn);

    const dialog = await waitFor(() => {
      const el = session.container.querySelector("[role='dialog']");
      if (!el) {
        throw new Error("Add child modal did not open");
      }
      return el as HTMLElement;
    });

    const input = within(dialog).getByLabelText("Child's name");
    fireEvent.change(input, { target: { value: childName } });

    const submitBtn = within(dialog).getByRole("button", {
      name: "Add child",
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      if (session.container.querySelector("[role='dialog']")) {
        throw new Error("Add child modal did not close");
      }
      const memberList = session.container.querySelector(".member-list");
      if (
        !memberList ||
        !within(memberList as HTMLElement).queryByText(childName)
      ) {
        throw new Error(
          `Child "${childName}" did not appear in Family Member list`,
        );
      }
    });
  }

  /**
   * Admins manage Guardians in FamilySettingsModal; non-admin Guardians have no
   * Settings button in App.tsx, so they exercise the public updateChildGuardians
   * domain service and Firestore rules seam directly.
   */
  private async setGuardianState(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
    shouldBeGuardian: boolean,
  ): Promise<void> {
    const actor = this.getMemberRecord(actingMember);
    const familyId = this.getFamilyId(familyName);
    const session = await this.openFreshSession(actingMember);

    if (actor.isAdmin && actor.familyId === familyId) {
      const dialog = await this.openSettingsDialog(session);
      const card = this.findChildCardInDialog(dialog, childName);
      const checkbox = within(card).getByLabelText(
        targetAdultName,
      ) as HTMLInputElement;
      if (checkbox.checked !== shouldBeGuardian) {
        fireEvent.click(checkbox);
        await waitFor(() => {
          const updatedCard = this.findChildCardInDialog(dialog, childName);
          const updatedCheckbox = within(updatedCard).getByLabelText(
            targetAdultName,
          ) as HTMLInputElement;
          if (updatedCheckbox.checked !== shouldBeGuardian) {
            throw new Error(
              `Guardian checkbox for "${targetAdultName}" did not update to ${shouldBeGuardian}`,
            );
          }
        });
      }
      await this.closeSettingsDialog(session);
      return;
    }

    const childDoc = await this.findChildMemberDoc(familyId, childName);
    if (!childDoc) {
      throw new Error(
        `Managed child "${childName}" not found in "${familyName}"`,
      );
    }
    const targetUid = this.getMemberUid(targetAdultName);
    const currentGuardians = childDoc.guardianIds ?? [];
    const nextGuardians = shouldBeGuardian
      ? currentGuardians.includes(targetUid)
        ? currentGuardians
        : [...currentGuardians, targetUid]
      : currentGuardians.filter((id) => id !== targetUid);

    await updateChildGuardians(
      familyId,
      childDoc.id,
      nextGuardians,
      session.user,
      session.db,
    );
  }

  async assignGuardian(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<void> {
    await this.setGuardianState(
      actingMember,
      familyName,
      childName,
      targetAdultName,
      true,
    );
  }

  async removeGuardian(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<void> {
    await this.setGuardianState(
      actingMember,
      familyName,
      childName,
      targetAdultName,
      false,
    );
  }

  async attemptRemoveLastGuardian(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<GuardianRejectionObservation> {
    const actor = this.getMemberRecord(actingMember);
    const familyId = this.getFamilyId(familyName);
    const session = await this.openFreshSession(actingMember);

    if (actor.isAdmin && actor.familyId === familyId) {
      const dialog = await this.openSettingsDialog(session);
      const card = this.findChildCardInDialog(dialog, childName);
      const checkbox = within(card).getByLabelText(
        targetAdultName,
      ) as HTMLInputElement;
      fireEvent.click(checkbox);

      const alert = await within(dialog).findByRole("alert");
      const error = alert.textContent?.trim();
      await this.closeSettingsDialog(session);
      return { rejected: true, error };
    }

    const childDoc = await this.findChildMemberDoc(familyId, childName);
    if (!childDoc) {
      throw new Error(
        `Managed child "${childName}" not found in "${familyName}"`,
      );
    }
    try {
      await updateChildGuardians(
        familyId,
        childDoc.id,
        [],
        session.user,
        session.db,
      );
      return { rejected: false };
    } catch (err) {
      return {
        rejected: true,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async attemptAssignGuardianUnauthorized(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<GuardianRejectionObservation> {
    const familyId = this.getFamilyId(familyName);
    const session = await this.ensureSession(actingMember);
    const childDoc = await this.findChildMemberDoc(familyId, childName);
    if (!childDoc) {
      throw new Error(
        `Managed child "${childName}" not found in "${familyName}"`,
      );
    }

    const targetUid = this.getMemberUid(targetAdultName);
    const currentGuardians = childDoc.guardianIds ?? [];
    const nextGuardians = currentGuardians.includes(targetUid)
      ? currentGuardians
      : [...currentGuardians, targetUid];

    try {
      await updateChildGuardians(
        familyId,
        childDoc.id,
        nextGuardians,
        session.user,
        session.db,
      );
      return { rejected: false };
    } catch (err) {
      return {
        rejected: true,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async getChildProfileState(
    familyName: string,
    childName: string,
    observerName: string,
  ): Promise<ChildProfileObservation> {
    const familyId = this.getFamilyId(familyName);
    const observer = this.getMemberRecord(observerName);

    const childDoc = await this.findChildMemberDoc(familyId, childName);
    const existsInFamily = childDoc !== null;

    const uidToName = new Map<string, string>();
    for (const member of this.members.values()) {
      uidToName.set(member.uid, member.name);
    }

    const guardianNames = (childDoc?.guardianIds ?? []).map(
      (id) => uidToName.get(id) ?? id,
    );

    const observerSession = await this.openFreshSession(observerName);
    const memberList = observerSession.container.querySelector(".member-list");
    const childElement = memberList
      ? within(memberList as HTMLElement).queryByText(childName)
      : null;
    const isVisibleInMemberList = childElement !== null;

    let observerCanManageChildWishes = false;
    if (childElement) {
      const childRow = childElement.closest(".member-row");
      if (childRow) {
        fireEvent.click(childRow);
        await waitFor(() => {
          const headings = Array.from(
            observerSession.container.querySelectorAll(".panel h2"),
          );
          const hasChildHeading = headings.some((h) =>
            h.textContent?.includes(childName),
          );
          if (!hasChildHeading) {
            throw new Error("Wishlist panel did not update to selected child");
          }
        });
        observerCanManageChildWishes = Boolean(
          observerSession.queries.queryByRole("button", {
            name: "Add child wish",
          }),
        );
      }
    }

    let displayedGuardianNames: string[] | undefined;
    if (observer.isAdmin && observer.familyId === familyId && existsInFamily) {
      const dialog = await this.openSettingsDialog(observerSession);
      const card = this.findChildCardInDialog(dialog, childName);
      const checkboxes = Array.from(
        card.querySelectorAll("input[type='checkbox']"),
      ) as HTMLInputElement[];
      displayedGuardianNames = checkboxes
        .filter((cb) => cb.checked)
        .map((cb) => cb.closest("label")?.textContent?.trim() ?? "")
        .filter(Boolean);
      await this.closeSettingsDialog(observerSession);
    }

    return {
      existsInFamily,
      isVisibleInMemberList,
      guardianNames,
      displayedGuardianNames,
      observerCanManageChildWishes,
    };
  }

  async cleanup(): Promise<void> {
    await this.reset();
    await this.emulator.cleanup();
  }
}
