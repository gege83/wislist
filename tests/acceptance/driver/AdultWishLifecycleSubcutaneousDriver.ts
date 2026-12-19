/** Layer 4: Concrete React and Firestore emulator driver for Adult Wish Lifecycle. */
import { fireEvent, waitFor, within } from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
import { normalizeEmail } from "../../../src/lib/auth";
import type { UserProfile } from "../../../src/types";
import {
  AcceptanceEmulatorEnvironment,
  cleanupSessionContainers,
} from "../harness/acceptanceHarness";
import {
  renderAppSession,
  withWindowConfirmAccepted,
  type AppSessionHandle,
} from "../harness/subcutaneousSession";
import type {
  AdultWishInput,
  AdultWishLifecycleDriver,
  AdultWishObservation,
} from "../prototype/AdultWishLifecycleDriver";

interface MemberRecord {
  name: string;
  uid: string;
  email: string;
  familyId: string;
  isAdmin: boolean;
  profile: UserProfile;
}

type SessionState = MemberRecord & AppSessionHandle;

export class AdultWishLifecycleSubcutaneousDriver implements AdultWishLifecycleDriver {
  private readonly emulator = new AcceptanceEmulatorEnvironment(
    "adult-wish-lifecycle",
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
    const memberUid = this.getMemberUid(memberName);
    const email = `${memberUid}@example.com`;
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
      await setDoc(doc(adminDb, `families/${familyId}/members/${memberUid}`), {
        id: memberUid,
        kind: "adult",
        displayName: memberName,
        userId: memberUid,
        admin: isAdmin,
        createdAt: now,
        createdBy: memberUid,
        removedAt: null,
      });
      await setDoc(doc(adminDb, `users/${memberUid}`), profile);
    });

    this.members.set(memberName, {
      name: memberName,
      uid: memberUid,
      email,
      familyId,
      isAdmin,
      profile,
    });
  }

  private async ensureMyWishesOpen(session: SessionState): Promise<void> {
    const heading = session.container.querySelector("header.topbar h1");
    if (heading?.textContent === "My wishes") {
      return;
    }

    const myWishesBtn = await session.queries.findByRole("button", {
      name: "My wishes",
    });
    fireEvent.click(myWishesBtn);

    await session.queries.findByRole("heading", {
      name: "My wishes",
    });
  }

  private async ensureMemberSelectedInFamilyView(
    session: SessionState,
    recipientName: string,
  ): Promise<void> {
    const wishesSection = session.container.querySelector("#wishes");
    const headingText = wishesSection?.querySelector("h2")?.textContent ?? "";
    if (headingText.includes(recipientName)) {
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

    const memberBtn = await within(memberList as HTMLElement).findByRole(
      "button",
      { name: new RegExp(`^${recipientName}\\b`) },
    );
    fireEvent.click(memberBtn);

    await waitFor(() => {
      const h2 = session.container.querySelector("#wishes h2");
      if (!h2?.textContent?.includes(recipientName)) {
        throw new Error(`Member "${recipientName}" wishes panel not selected`);
      }
      const loading = session.container.querySelector(
        "#wishes .empty-members-hint",
      );
      if (loading?.textContent === "Loading…") {
        throw new Error("Wishes are still loading");
      }
    });
  }

  async openMyWishes(memberName: string, familyName: string): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session);
  }

  async openMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(observerName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);
  }

  async createWish(
    memberName: string,
    familyName: string,
    wish: AdultWishInput,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session);

    const newWishBtn = await session.queries.findByRole("button", {
      name: "New wish",
    });
    fireEvent.click(newWishBtn);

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
      const rows = this.readRowsFromContainer(session.container, ".wish-list");
      if (!rows.some((r) => r.title === wish.title)) {
        throw new Error(`Wish "${wish.title}" did not appear`);
      }
    });
  }

  async editWish(
    memberName: string,
    familyName: string,
    currentTitle: string,
    updates: AdultWishInput,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session);

    const wishRow = this.findRowInContainer(
      session.container,
      ".wish-list",
      currentTitle,
    );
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
      const rows = this.readRowsFromContainer(session.container, ".wish-list");
      if (!rows.some((r) => r.title === updates.title)) {
        throw new Error(`Updated wish "${updates.title}" did not appear`);
      }
    });
  }

  async deleteWish(
    memberName: string,
    familyName: string,
    wishTitle: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session);

    const wishRow = this.findRowInContainer(
      session.container,
      ".wish-list",
      wishTitle,
    );
    const deleteBtn = within(wishRow).getByTitle("Delete wish");
    withWindowConfirmAccepted(() => {
      fireEvent.click(deleteBtn);
    });

    await waitFor(() => {
      const rows = this.readRowsFromContainer(session.container, ".wish-list");
      if (rows.some((r) => r.title === wishTitle)) {
        throw new Error(`Wish "${wishTitle}" was not deleted`);
      }
    });
  }

  private findRowInContainer(
    container: HTMLElement,
    rootSelector: string,
    title: string,
  ): HTMLElement {
    const root = container.querySelector(rootSelector);
    if (!root) {
      throw new Error(`Wish container "${rootSelector}" not found`);
    }
    const rows = Array.from(root.querySelectorAll("article.wish-row"));
    const match = rows.find((row) => row.textContent?.includes(title));
    if (!match) {
      throw new Error(
        `Wish row with title "${title}" not found in "${rootSelector}"`,
      );
    }
    return match as HTMLElement;
  }

  private readRowsFromContainer(
    container: HTMLElement,
    rootSelector: string,
  ): AdultWishObservation[] {
    const root = container.querySelector(rootSelector);
    if (!root) return [];
    const rows = Array.from(root.querySelectorAll("article.wish-row"));
    return rows.map((row) => {
      const titleEl = row.querySelector("div > span");
      const descEl = row.querySelector("p.wish-desc");
      return {
        title: titleEl?.textContent?.trim() ?? "",
        description: descEl?.textContent?.trim() || undefined,
      };
    });
  }

  private async observeWishes(
    session: SessionState,
    rootSelector: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<AdultWishObservation[]> {
    if (options?.waitForTitle) {
      const target = options.waitForTitle;
      await waitFor(() => {
        const rows = this.readRowsFromContainer(
          session.container,
          rootSelector,
        );
        if (!rows.some((r) => r.title === target)) {
          throw new Error(`Waiting for wish "${target}" to appear`);
        }
      });
    }

    if (options?.waitForAbsentTitle) {
      const target = options.waitForAbsentTitle;
      await waitFor(() => {
        const rows = this.readRowsFromContainer(
          session.container,
          rootSelector,
        );
        if (rows.some((r) => r.title === target)) {
          throw new Error(`Waiting for wish "${target}" to disappear`);
        }
      });
    }

    return this.readRowsFromContainer(session.container, rootSelector);
  }

  async getVisibleMyWishes(
    memberName: string,
    familyName: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<AdultWishObservation[]> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session);
    return this.observeWishes(session, ".wish-list", options);
  }

  async getVisibleMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<AdultWishObservation[]> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(observerName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);
    return this.observeWishes(session, "#wishes", options);
  }
}
