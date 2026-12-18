/** Layer 4: Concrete React and Firestore emulator driver for Guardian Gift Workflow. */
import { vi } from "vitest";
import { fireEvent, waitFor, within } from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { normalizeEmail } from "../../../src/lib/auth";
import { getActiveWishesForRecipient } from "../../../src/lib/wishes";
import type { UserProfile } from "../../../src/types";
import { createModularFirestoreAdapter } from "../../helpers/firestore";
import {
  AcceptanceEmulatorEnvironment,
  cleanupSessionContainers,
} from "../harness/acceptanceHarness";
import {
  renderAppSession,
  type AppSessionHandle,
} from "../harness/subcutaneousSession";
import type {
  ChildSurprisePrivacyObservation,
  GuardianGiftIdeaObservation,
  GuardianGiftWorkflowDriver,
  GuardianWishInput,
  GuardianWishObservation,
} from "../prototype/GuardianGiftWorkflowDriver";

interface MemberRecord {
  name: string;
  uid: string;
  email: string;
  familyId: string;
  isAdmin: boolean;
  profile: UserProfile;
}

type SessionState = MemberRecord & AppSessionHandle;

export class GuardianGiftWorkflowSubcutaneousDriver implements GuardianGiftWorkflowDriver {
  private readonly emulator = new AcceptanceEmulatorEnvironment(
    "guardian-gift-workflow",
  );
  private readonly members = new Map<string, MemberRecord>();
  private readonly sessions = new Map<string, SessionState>();
  private readonly familyIds = new Map<string, string>();
  private readonly childIds = new Map<string, string>();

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
    this.childIds.clear();
    cleanupSessionContainers();
    await this.emulator.clearFirestore();
  }

  async cleanup(): Promise<void> {
    await this.reset();
    await this.emulator.cleanup();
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

  private getChildKey(familyName: string, childName: string): string {
    return `${familyName}::${childName}`;
  }

  private getChildId(familyName: string, childName: string): string {
    const id = this.childIds.get(this.getChildKey(familyName, childName));
    if (!id) {
      throw new Error(
        `Managed child "${childName}" in family "${familyName}" has not been created`,
      );
    }
    return id;
  }

  private async ensureSession(memberName: string): Promise<SessionState> {
    const existing = this.sessions.get(memberName);
    if (existing) {
      return existing;
    }

    const member = this.getMemberRecord(memberName);
    const handle = await renderAppSession(this.getTestEnv(), member);
    const session: SessionState = { ...member, ...handle };
    this.sessions.set(memberName, session);
    return session;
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

  async createManagedChildProfile(
    actingMember: string,
    familyName: string,
    childName: string,
  ): Promise<void> {
    const familyId = this.getFamilyId(familyName);
    const acting = this.getMemberRecord(actingMember);
    const childId = `child-${childName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`;
    const now = new Date().toISOString();

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, `families/${familyId}/members/${childId}`), {
        id: childId,
        kind: "managedChild",
        displayName: childName,
        guardianIds: [acting.uid],
        createdAt: now,
        createdBy: acting.uid,
        removedAt: null,
      });
    });

    this.childIds.set(this.getChildKey(familyName, childName), childId);
  }

  async assignGuardian(
    _actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<void> {
    const familyId = this.getFamilyId(familyName);
    const childId = this.getChildId(familyName, childName);
    const target = this.getMemberRecord(targetAdultName);

    await this.getTestEnv().withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      const childRef = doc(adminDb, `families/${familyId}/members/${childId}`);
      const childSnap = await getDoc(childRef);
      const existing = (childSnap.data()?.guardianIds as string[]) ?? [];
      const next = existing.includes(target.uid)
        ? existing
        : [...existing, target.uid];
      await setDoc(childRef, { guardianIds: next }, { merge: true });
    });
  }

  private async ensureChildSelected(
    session: SessionState,
    childName: string,
  ): Promise<void> {
    const wishesSection = session.container.querySelector("#wishes");
    const headingText = wishesSection?.querySelector("h2")?.textContent ?? "";
    if (headingText.includes(childName)) {
      return;
    }

    const familyNavBtn = session.queries.queryByRole("button", {
      name: "Family",
    });
    if (familyNavBtn) {
      fireEvent.click(familyNavBtn);
    }

    const memberList = session.container.querySelector(".member-list");
    if (!memberList) {
      throw new Error("Family member list is not rendered");
    }

    const childButton = await within(memberList as HTMLElement).findByRole(
      "button",
      { name: new RegExp(`^${childName}\\b`) },
    );
    fireEvent.click(childButton);

    await waitFor(() => {
      const h2 = session.container.querySelector("#wishes h2");
      if (!h2?.textContent?.includes(childName)) {
        throw new Error(`Child "${childName}" wishes panel not selected yet`);
      }
      const loading = session.container.querySelector(
        "#wishes .empty-members-hint",
      );
      if (loading?.textContent === "Loading…") {
        throw new Error("Wishes are still loading");
      }
    });
  }

  async openManagedChildView(
    memberName: string,
    _familyName: string,
    childName: string,
  ): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureChildSelected(session, childName);
  }

  async createChildWish(
    guardianName: string,
    _familyName: string,
    childName: string,
    wish: GuardianWishInput,
  ): Promise<void> {
    const session = await this.ensureSession(guardianName);
    await this.ensureChildSelected(session, childName);

    const addWishBtn = await session.queries.findByRole("button", {
      name: "Add child wish",
    });
    fireEvent.click(addWishBtn);

    const dialog = await session.queries.findByRole("dialog");
    const titleInput = dialog.querySelector(
      "#wish-title-input",
    ) as HTMLInputElement;
    const descInput = dialog.querySelector(
      "#wish-desc-input",
    ) as HTMLTextAreaElement;

    fireEvent.change(titleInput, { target: { value: wish.title } });
    if (wish.description !== undefined) {
      fireEvent.change(descInput, { target: { value: wish.description } });
    }

    const submitBtn = within(dialog).getByRole("button", {
      name: "Add a wish",
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      if (session.container.querySelector("[role='dialog']")) {
        throw new Error("Wish modal did not close");
      }
      const wishesPanel = session.container.querySelector("#wishes");
      if (!wishesPanel?.textContent?.includes(wish.title)) {
        throw new Error(`Child wish "${wish.title}" did not appear`);
      }
    });
  }

  async editChildWish(
    guardianName: string,
    _familyName: string,
    childName: string,
    currentTitle: string,
    updates: GuardianWishInput,
  ): Promise<void> {
    const session = await this.ensureSession(guardianName);
    await this.ensureChildSelected(session, childName);

    const wishRow = this.findRowInPanel(session, "#wishes", currentTitle);
    const editBtn = within(wishRow).getByTitle("Edit wish");
    fireEvent.click(editBtn);

    const dialog = await session.queries.findByRole("dialog");
    const titleInput = dialog.querySelector(
      "#wish-title-input",
    ) as HTMLInputElement;
    const descInput = dialog.querySelector(
      "#wish-desc-input",
    ) as HTMLTextAreaElement;

    fireEvent.change(titleInput, { target: { value: updates.title } });
    if (updates.description !== undefined) {
      fireEvent.change(descInput, { target: { value: updates.description } });
    }

    const saveBtn = within(dialog).getByRole("button", {
      name: "Save changes",
    });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      if (session.container.querySelector("[role='dialog']")) {
        throw new Error("Edit wish modal did not close");
      }
      const wishesPanel = session.container.querySelector("#wishes");
      if (!wishesPanel?.textContent?.includes(updates.title)) {
        throw new Error(`Updated child wish "${updates.title}" did not appear`);
      }
    });
  }

  async deleteChildWish(
    guardianName: string,
    _familyName: string,
    childName: string,
    wishTitle: string,
  ): Promise<void> {
    const session = await this.ensureSession(guardianName);
    await this.ensureChildSelected(session, childName);

    const wishRow = this.findRowInPanel(session, "#wishes", wishTitle);
    const deleteBtn = within(wishRow).getByTitle("Delete wish");
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      fireEvent.click(deleteBtn);
    } finally {
      confirmSpy.mockRestore();
    }

    await waitFor(() => {
      const wishesPanel = session.container.querySelector("#wishes");
      const rows = Array.from(
        wishesPanel?.querySelectorAll("article.wish-row") ?? [],
      );
      if (rows.some((r) => r.textContent?.includes(wishTitle))) {
        throw new Error(`Child wish "${wishTitle}" was not deleted`);
      }
    });
  }

  async addGiftIdeaForChild(
    memberName: string,
    _familyName: string,
    childName: string,
    idea: GuardianWishInput,
  ): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureChildSelected(session, childName);

    const addIdeaBtn = await session.queries.findByRole("button", {
      name: "Add idea",
    });
    fireEvent.click(addIdeaBtn);

    const dialog = await session.queries.findByRole("dialog");
    const titleInput = dialog.querySelector(
      "#idea-title-input",
    ) as HTMLInputElement;
    const descInput = dialog.querySelector(
      "#idea-desc-input",
    ) as HTMLTextAreaElement;

    fireEvent.change(titleInput, { target: { value: idea.title } });
    if (idea.description !== undefined) {
      fireEvent.change(descInput, { target: { value: idea.description } });
    }

    const submitBtn = within(dialog).getByRole("button", {
      name: "Save gift idea",
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      if (session.container.querySelector("[role='dialog']")) {
        throw new Error("Gift idea modal did not close");
      }
      const secretPanel = session.container.querySelector(".secret-panel");
      if (!secretPanel?.textContent?.includes(idea.title)) {
        throw new Error(`Gift idea "${idea.title}" did not appear`);
      }
    });
  }

  async claimChildWish(
    memberName: string,
    _familyName: string,
    childName: string,
    wishTitle: string,
  ): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureChildSelected(session, childName);
    await this.setUnclaimedOnlyFilter(session, false);

    const wishRow = this.findRowInPanel(session, "#wishes", wishTitle);
    const claimBtn = within(wishRow).getByRole("button", { name: "Claim" });
    fireEvent.click(claimBtn);

    await waitFor(() => {
      const updatedRow = this.findRowInPanel(session, "#wishes", wishTitle);
      if (!within(updatedRow).queryByRole("button", { name: "Unclaim" })) {
        throw new Error(`Wish "${wishTitle}" was not claimed`);
      }
    });
  }

  async claimChildGiftIdea(
    memberName: string,
    _familyName: string,
    childName: string,
    ideaTitle: string,
  ): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureChildSelected(session, childName);
    await this.setUnclaimedOnlyFilter(session, false);

    const ideaRow = this.findRowInPanel(session, ".secret-panel", ideaTitle);
    const claimBtn = within(ideaRow).getByRole("button", { name: "Claim" });
    fireEvent.click(claimBtn);

    await waitFor(() => {
      const updatedRow = this.findRowInPanel(
        session,
        ".secret-panel",
        ideaTitle,
      );
      if (!within(updatedRow).queryByRole("button", { name: "Unclaim" })) {
        throw new Error(`Gift idea "${ideaTitle}" was not claimed`);
      }
    });
  }

  private async setUnclaimedOnlyFilter(
    session: SessionState,
    enabled: boolean,
  ): Promise<void> {
    const filter = session.queries.queryByRole("checkbox", {
      name: "Unclaimed only",
    }) as HTMLInputElement | null;
    if (filter && filter.checked !== enabled) {
      fireEvent.click(filter);
    }
  }

  private findRowInPanel(
    session: SessionState,
    panelSelector: string,
    title: string,
  ): HTMLElement {
    const panel = session.container.querySelector(panelSelector);
    if (!panel) {
      throw new Error(`Panel "${panelSelector}" not found`);
    }
    const rows = Array.from(panel.querySelectorAll("article.wish-row"));
    const match = rows.find((row) => row.textContent?.includes(title));
    if (!match) {
      throw new Error(
        `Row with title "${title}" not found in "${panelSelector}"`,
      );
    }
    return match as HTMLElement;
  }

  private readRowsFromPanel(
    session: SessionState,
    panelSelector: string,
  ): GuardianWishObservation[] {
    const panel = session.container.querySelector(panelSelector);
    if (!panel) return [];
    const rows = Array.from(panel.querySelectorAll("article.wish-row"));
    return rows.map((row) => {
      const titleEl = row.querySelector("div > span");
      const descEl = row.querySelector("p.wish-desc");
      const claimBtn = row.querySelector("button.claim");
      return {
        title: titleEl?.textContent?.trim() ?? "",
        description: descEl?.textContent?.trim() || undefined,
        isClaimed: claimBtn?.classList.contains("claimed") ?? false,
      };
    });
  }

  async getVisibleWishesForChild(
    observerName: string,
    _familyName: string,
    childName: string,
    options?: {
      includeClaimed?: boolean;
      waitForTitle?: string;
      waitForAbsentTitle?: string;
    },
  ): Promise<GuardianWishObservation[]> {
    const session = await this.ensureSession(observerName);
    await this.ensureChildSelected(session, childName);

    if (options?.includeClaimed) {
      await this.setUnclaimedOnlyFilter(session, false);
    }

    if (options?.waitForTitle) {
      const target = options.waitForTitle;
      await waitFor(() => {
        const rows = this.readRowsFromPanel(session, "#wishes");
        if (!rows.some((r) => r.title === target)) {
          throw new Error(`Waiting for child wish "${target}" to appear`);
        }
      });
    }

    if (options?.waitForAbsentTitle) {
      const target = options.waitForAbsentTitle;
      await waitFor(() => {
        const rows = this.readRowsFromPanel(session, "#wishes");
        if (rows.some((r) => r.title === target)) {
          throw new Error(`Waiting for child wish "${target}" to disappear`);
        }
      });
    }

    return this.readRowsFromPanel(session, "#wishes");
  }

  async getVisibleGiftIdeasForChild(
    observerName: string,
    _familyName: string,
    childName: string,
    options?: { includeClaimed?: boolean; waitForTitle?: string },
  ): Promise<GuardianGiftIdeaObservation[]> {
    const session = await this.ensureSession(observerName);
    await this.ensureChildSelected(session, childName);

    if (options?.includeClaimed) {
      await this.setUnclaimedOnlyFilter(session, false);
    }

    if (options?.waitForTitle) {
      const target = options.waitForTitle;
      await waitFor(() => {
        const rows = this.readRowsFromPanel(session, ".secret-panel");
        if (!rows.some((r) => r.title === target)) {
          throw new Error(`Waiting for gift idea "${target}" to appear`);
        }
      });
    }

    return this.readRowsFromPanel(session, ".secret-panel");
  }

  async observeChildSurprisePrivacy(
    familyName: string,
    childName: string,
  ): Promise<ChildSurprisePrivacyObservation> {
    const familyId = this.getFamilyId(familyName);
    const childId = this.getChildId(familyName, childName);
    const childDb = createModularFirestoreAdapter(this.getTestEnv(), childId);

    const wishes = await getActiveWishesForRecipient(
      childId,
      familyId,
      childDb,
    );

    const visibleWishTitles: string[] = [];
    let wishesRevealClaimStatus = false;
    for (const w of wishes) {
      visibleWishTitles.push(w.title);
      if ("claimedBy" in w || "claimantId" in w || "isClaimed" in w) {
        wishesRevealClaimStatus = true;
      }
    }

    let canSeeGiftIdeas: boolean;
    try {
      await getDocs(
        query(
          collection(childDb, "giftIdeas"),
          where("familyId", "==", familyId),
          where("recipientId", "==", childId),
        ),
      );
      canSeeGiftIdeas = true;
    } catch {
      canSeeGiftIdeas = false;
    }

    let canSeeClaims: boolean;
    try {
      await getDocs(
        query(
          collection(childDb, "claims"),
          where("familyId", "==", familyId),
          where("recipientId", "==", childId),
        ),
      );
      canSeeClaims = true;
    } catch {
      canSeeClaims = false;
    }

    return {
      visibleWishTitles,
      wishesRevealClaimStatus,
      canSeeGiftIdeas,
      canSeeClaims,
    };
  }
}
