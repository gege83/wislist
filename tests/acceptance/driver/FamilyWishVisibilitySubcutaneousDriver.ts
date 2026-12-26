/** Layer 4: Concrete React and Firestore emulator driver for Family Wish Visibility. */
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
  setUnclaimedOnlyFilter,
  withWindowConfirmAccepted,
  type AppSessionHandle,
} from "../harness/subcutaneousSession";
import type {
  FamilyWishVisibilityDriver,
  OfflineIndicatorObservation,
  WishVisibilityInput,
  WishVisibilityObservation,
} from "../prototype/FamilyWishVisibilityDriver";

interface MemberRecord {
  name: string;
  uid: string;
  email: string;
  isAdmin: boolean;
  profile: UserProfile;
}

type SessionState = MemberRecord & AppSessionHandle;

export class FamilyWishVisibilitySubcutaneousDriver implements FamilyWishVisibilityDriver {
  private readonly emulator = new AcceptanceEmulatorEnvironment(
    "family-wish-visibility",
  );
  private readonly members = new Map<string, MemberRecord>();
  private readonly sessions = new Map<string, SessionState>();
  private readonly familyIds = new Map<string, string>();
  private familyCounter = 0;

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
    this.familyCounter = 0;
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
    this.familyCounter += 1;
    const familyId = `fam-${familyName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${this.familyCounter}`;
    const adminUid = this.getMemberUid(adminName);
    const email = `${adminUid}@example.com`;
    const now = new Date().toISOString();

    this.familyIds.set(familyName, familyId);

    const existingMember = this.members.get(adminName);
    const profile: UserProfile = existingMember?.profile ?? {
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
      if (!existingMember) {
        await setDoc(doc(adminDb, `users/${adminUid}`), profile);
      }
    });

    if (!existingMember) {
      this.members.set(adminName, {
        name: adminName,
        uid: adminUid,
        email,
        isAdmin: true,
        profile,
      });
    }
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

    const existingMember = this.members.get(memberName);
    const profile: UserProfile = existingMember?.profile ?? {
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
      if (!existingMember) {
        await setDoc(doc(adminDb, `users/${memberUid}`), profile);
      }
    });

    if (!existingMember) {
      this.members.set(memberName, {
        name: memberName,
        uid: memberUid,
        email,
        isAdmin,
        profile,
      });
    }
  }

  private async ensureFamilySelected(
    session: SessionState,
    familyName: string,
  ): Promise<void> {
    const familyId = this.getFamilyId(familyName);
    const selects = Array.from(
      session.container.querySelectorAll(".sidebar select"),
    ) as HTMLSelectElement[];
    const familySelect = selects.find((el) =>
      Array.from(el.options).some((opt) => opt.value === familyId),
    );

    if (familySelect && familySelect.value !== familyId) {
      fireEvent.change(familySelect, { target: { value: familyId } });
      await waitFor(() => {
        const updated = Array.from(
          session.container.querySelectorAll(".sidebar select"),
        ).find((el) =>
          Array.from((el as HTMLSelectElement).options).some(
            (opt) => opt.value === familyId,
          ),
        ) as HTMLSelectElement | undefined;
        if (updated?.value !== familyId) {
          throw new Error(`Family "${familyName}" not selected yet`);
        }
        const eyebrow = session.container.querySelector(
          "header.topbar .eyebrow",
        );
        if (eyebrow?.textContent?.trim() !== familyName) {
          throw new Error(`Topbar did not switch to "${familyName}"`);
        }
      });
    }
  }

  private async ensureMyWishesOpen(
    session: SessionState,
    familyName: string,
  ): Promise<void> {
    await this.ensureFamilySelected(session, familyName);

    const heading = session.container.querySelector("header.topbar h1");
    if (heading?.textContent !== "My wishes") {
      const myWishesBtn = await session.queries.findByRole("button", {
        name: "My wishes",
      });
      fireEvent.click(myWishesBtn);

      await session.queries.findByRole("heading", {
        name: "My wishes",
      });
    }
  }

  private async ensureMemberSelectedInFamilyView(
    session: SessionState,
    familyName: string,
    recipientName: string,
  ): Promise<void> {
    await this.ensureFamilySelected(session, familyName);

    const familyNavBtn = session.queries.queryByRole("button", {
      name: "Family",
    });
    if (familyNavBtn && !familyNavBtn.classList.contains("active")) {
      fireEvent.click(familyNavBtn);
    }

    const wishesSection = session.container.querySelector("#wishes");
    const headingText = wishesSection?.querySelector("h2")?.textContent ?? "";
    if (!headingText.includes(recipientName)) {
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
          throw new Error(
            `Member "${recipientName}" wishes panel not selected`,
          );
        }
        const loading = session.container.querySelector(
          "#wishes .empty-members-hint",
        );
        if (loading?.textContent === "Loading…") {
          throw new Error("Wishes are still loading");
        }
      });
    }

    setUnclaimedOnlyFilter(session, false);
  }

  async createWish(
    memberName: string,
    familyName: string,
    wish: WishVisibilityInput,
  ): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session, familyName);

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
    updates: WishVisibilityInput,
  ): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session, familyName);

    const wishRow = await waitFor(() =>
      this.findRowInContainer(session.container, ".wish-list", currentTitle),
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
    const session = await this.ensureSession(memberName);
    await this.ensureMyWishesOpen(session, familyName);

    const wishRow = await waitFor(() =>
      this.findRowInContainer(session.container, ".wish-list", wishTitle),
    );
    const deleteBtn = within(wishRow).getByTitle("Delete wish");

    await withWindowConfirmAccepted(() => {
      fireEvent.click(deleteBtn);
    });

    await waitFor(() => {
      const rows = this.readRowsFromContainer(session.container, ".wish-list");
      if (rows.some((r) => r.title === wishTitle)) {
        throw new Error(`Wish "${wishTitle}" still visible after delete`);
      }
    });
  }

  async openMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
  ): Promise<void> {
    const session = await this.ensureSession(observerName);
    await this.ensureMemberSelectedInFamilyView(
      session,
      familyName,
      recipientName,
    );
  }

  async getVisibleWishesForMember(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<WishVisibilityObservation[]> {
    const session = await this.ensureSession(observerName);
    await this.ensureMemberSelectedInFamilyView(
      session,
      familyName,
      recipientName,
    );

    if (options?.waitForTitle || options?.waitForAbsentTitle) {
      await waitFor(() => {
        const rows = this.readRowsFromContainer(
          session.container,
          "#wishes .wish-list",
        );
        if (
          options.waitForTitle &&
          !rows.some((r) => r.title === options.waitForTitle)
        ) {
          throw new Error(
            `Expected wish "${options.waitForTitle}" for "${recipientName}"`,
          );
        }
        if (
          options.waitForAbsentTitle &&
          rows.some((r) => r.title === options.waitForAbsentTitle)
        ) {
          throw new Error(
            `Expected wish "${options.waitForAbsentTitle}" to be absent`,
          );
        }
      });
    }

    return this.readRowsFromContainer(session.container, "#wishes .wish-list");
  }

  async loseNetworkConnectivity(memberName: string): Promise<void> {
    await this.ensureSession(memberName);
    fireEvent(window, new Event("offline"));
  }

  async restoreNetworkConnectivity(memberName: string): Promise<void> {
    await this.ensureSession(memberName);
    fireEvent(window, new Event("online"));
  }

  async getOfflineIndicator(
    memberName: string,
  ): Promise<OfflineIndicatorObservation> {
    const session = await this.ensureSession(memberName);
    const banner = session.container.querySelector(".offline-banner");
    if (!banner) {
      return { visible: false };
    }
    return {
      visible: true,
      message: banner.textContent?.trim() ?? "",
    };
  }

  private findRowInContainer(
    container: HTMLElement,
    listSelector: string,
    title: string,
  ): HTMLElement {
    const list = container.querySelector(listSelector);
    if (!list) {
      throw new Error(`List "${listSelector}" not found`);
    }
    const row = Array.from(list.querySelectorAll("article.wish-row")).find(
      (el) => {
        const titleEl = el.querySelector("span[style*='font-weight: 600']");
        return titleEl?.textContent?.trim() === title;
      },
    );
    if (!row) {
      throw new Error(`Row "${title}" not found in "${listSelector}"`);
    }
    return row as HTMLElement;
  }

  private readRowsFromContainer(
    container: HTMLElement,
    listSelector: string,
  ): WishVisibilityObservation[] {
    const list = container.querySelector(listSelector);
    if (!list) return [];

    return Array.from(list.querySelectorAll("article.wish-row")).map((row) => {
      const title =
        row
          .querySelector("span[style*='font-weight: 600']")
          ?.textContent?.trim() ?? "";
      const desc = row.querySelector(".wish-desc")?.textContent?.trim();
      return {
        title,
        description: desc || undefined,
      };
    });
  }
}
