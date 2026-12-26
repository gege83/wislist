/** Layer 4: Concrete React and Firestore emulator driver for Claims and My Claims. */
import { fireEvent, waitFor, within } from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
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
  setUnclaimedOnlyFilter,
  withWindowConfirmAccepted,
  type AppSessionHandle,
} from "../harness/subcutaneousSession";
import type {
  ClaimTargetInput,
  ClaimsAndMyClaimsDriver,
  FamilyClaimTargetObservation,
  MyClaimObservation,
  RecipientSurprisePrivacyObservation,
} from "../prototype/ClaimsAndMyClaimsDriver";

interface MemberRecord {
  name: string;
  uid: string;
  email: string;
  familyId: string;
  isAdmin: boolean;
  profile: UserProfile;
}

type SessionState = MemberRecord & AppSessionHandle;

export class ClaimsAndMyClaimsSubcutaneousDriver implements ClaimsAndMyClaimsDriver {
  private readonly emulator = new AcceptanceEmulatorEnvironment(
    "claims-and-my-claims",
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

  private async ensureMyClaimsOpen(session: SessionState): Promise<void> {
    const existing = session.container.querySelector(".my-claims-screen");
    if (!existing) {
      const myClaimsBtn = await session.queries.findByRole("button", {
        name: "My claims",
      });
      fireEvent.click(myClaimsBtn);
    }

    await waitFor(() => {
      const screen = session.container.querySelector(".my-claims-screen");
      if (!screen) {
        throw new Error("My Claims screen did not open");
      }
      if (screen.querySelector(".loading-container")) {
        throw new Error("My Claims screen is still loading");
      }
    });
  }

  private async ensureMemberSelectedInFamilyView(
    session: SessionState,
    recipientName: string,
  ): Promise<void> {
    const wishesSection = session.container.querySelector("#wishes");
    const headingText = wishesSection?.querySelector("h2")?.textContent ?? "";
    if (headingText.includes(recipientName)) {
      setUnclaimedOnlyFilter(session, false);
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

    setUnclaimedOnlyFilter(session, false);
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

  async openMyClaims(memberName: string): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureMyClaimsOpen(session);
  }

  async createWish(
    memberName: string,
    familyName: string,
    wish: ClaimTargetInput,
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
      const rows = this.readWishListTitles(session.container, ".wish-list");
      if (!rows.includes(wish.title)) {
        throw new Error(`Wish "${wish.title}" did not appear`);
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

    const wishRow = this.findRowByTitle(
      session.container,
      ".wish-list",
      wishTitle,
    );
    const deleteBtn = within(wishRow).getByTitle("Delete wish");

    await withWindowConfirmAccepted(() => {
      fireEvent.click(deleteBtn);
    });

    await waitFor(() => {
      const titles = this.readWishListTitles(session.container, ".wish-list");
      if (titles.includes(wishTitle)) {
        throw new Error(`Wish "${wishTitle}" still visible after delete`);
      }
    });
  }

  async addGiftIdea(
    memberName: string,
    familyName: string,
    recipientName: string,
    idea: ClaimTargetInput,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);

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

    const saveBtn = within(dialog).getByRole("button", {
      name: "Save gift idea",
    });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      if (session.container.querySelector("[role='dialog']")) {
        throw new Error("Gift idea modal did not close");
      }
      const rows = this.readWishListTitles(
        session.container,
        ".secret-panel .wish-list",
      );
      if (!rows.includes(idea.title)) {
        throw new Error(`Gift idea "${idea.title}" did not appear`);
      }
    });
  }

  async claimWish(
    memberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);

    const wishRow = await waitFor(() =>
      this.findRowByTitle(session.container, "#wishes .wish-list", wishTitle),
    );
    const claimBtn = within(wishRow).getByRole("button", { name: "Claim" });
    fireEvent.click(claimBtn);

    await waitFor(() => {
      const obs = this.readClaimTargetsFromSection(
        session.container,
        "#wishes .wish-list",
      );
      const match = obs.find((w) => w.title === wishTitle);
      if (!match?.claimedByCurrentMember) {
        throw new Error(`Wish "${wishTitle}" not claimed by ${memberName}`);
      }
    });
  }

  async unclaimWishInFamilyView(
    memberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);

    const wishRow = await waitFor(() =>
      this.findRowByTitle(session.container, "#wishes .wish-list", wishTitle),
    );
    const unclaimBtn = within(wishRow).getByRole("button", { name: "Unclaim" });
    fireEvent.click(unclaimBtn);

    await waitFor(() => {
      const obs = this.readClaimTargetsFromSection(
        session.container,
        "#wishes .wish-list",
      );
      const match = obs.find((w) => w.title === wishTitle);
      if (!match || match.isClaimed) {
        throw new Error(`Wish "${wishTitle}" still claimed`);
      }
    });
  }

  async claimGiftIdea(
    memberName: string,
    familyName: string,
    recipientName: string,
    ideaTitle: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(memberName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);

    const ideaRow = await waitFor(() =>
      this.findRowByTitle(
        session.container,
        ".secret-panel .wish-list",
        ideaTitle,
      ),
    );
    const claimBtn = within(ideaRow).getByRole("button", { name: "Claim" });
    fireEvent.click(claimBtn);

    await waitFor(() => {
      const obs = this.readClaimTargetsFromSection(
        session.container,
        ".secret-panel .wish-list",
      );
      const match = obs.find((i) => i.title === ideaTitle);
      if (!match?.claimedByCurrentMember) {
        throw new Error(
          `Gift Idea "${ideaTitle}" not claimed by ${memberName}`,
        );
      }
    });
  }

  async concurrentlyClaimWish(
    firstMemberName: string,
    secondMemberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void> {
    this.getFamilyId(familyName);
    const firstSession = await this.ensureSession(firstMemberName);
    const secondSession = await this.ensureSession(secondMemberName);

    await Promise.all([
      this.ensureMemberSelectedInFamilyView(firstSession, recipientName),
      this.ensureMemberSelectedInFamilyView(secondSession, recipientName),
    ]);

    await waitFor(() => {
      const firstObs = this.readClaimTargetsFromSection(
        firstSession.container,
        "#wishes .wish-list",
      ).find((w) => w.title === wishTitle);
      const secondObs = this.readClaimTargetsFromSection(
        secondSession.container,
        "#wishes .wish-list",
      ).find((w) => w.title === wishTitle);
      if (!firstObs?.canClaim || !secondObs?.canClaim) {
        throw new Error(`Wish "${wishTitle}" not ready to claim in both views`);
      }
    });

    const firstRow = this.findRowByTitle(
      firstSession.container,
      "#wishes .wish-list",
      wishTitle,
    );
    const secondRow = this.findRowByTitle(
      secondSession.container,
      "#wishes .wish-list",
      wishTitle,
    );

    const firstBtn = within(firstRow).getByRole("button", { name: "Claim" });
    const secondBtn = within(secondRow).getByRole("button", { name: "Claim" });

    // Trigger both claims in the same synchronous turn so both transactions race.
    fireEvent.click(firstBtn);
    fireEvent.click(secondBtn);

    await waitFor(
      () => {
        const firstObs = this.readClaimTargetsFromSection(
          firstSession.container,
          "#wishes .wish-list",
        ).find((w) => w.title === wishTitle);
        const secondObs = this.readClaimTargetsFromSection(
          secondSession.container,
          "#wishes .wish-list",
        ).find((w) => w.title === wishTitle);

        if (!firstObs || !secondObs) {
          throw new Error("Wish row missing after concurrent claim");
        }

        const settled = [firstObs, secondObs];
        const winners = settled.filter((o) => o.claimedByCurrentMember);
        const losersWithConflict = settled.filter(
          (o) => o.isClaimed && !o.claimedByCurrentMember && o.conflictNotice,
        );

        if (winners.length !== 1 || losersWithConflict.length !== 1) {
          throw new Error("Concurrent claim race has not settled yet");
        }
      },
      { timeout: 5000 },
    );
  }

  async unclaimFromMyClaims(memberName: string, title: string): Promise<void> {
    const session = await this.ensureSession(memberName);
    await this.ensureMyClaimsOpen(session);

    const card = await waitFor(() => {
      const cards = Array.from(
        session.container.querySelectorAll(".my-claims-screen .claim-card"),
      );
      const found = cards.find(
        (el) => el.querySelector(".claim-title")?.textContent?.trim() === title,
      );
      if (!found) {
        throw new Error(`Claim card "${title}" not found in My Claims`);
      }
      return found as HTMLElement;
    });

    const unclaimBtn = within(card).getByRole("button", { name: "Unclaim" });
    fireEvent.click(unclaimBtn);

    await waitFor(() => {
      const cards = this.readMyClaimsFromContainer(session.container);
      if (cards.some((c) => c.title === title)) {
        throw new Error(`Claim "${title}" still visible in My Claims`);
      }
    });
  }

  async getMyClaims(
    memberName: string,
    options?: {
      waitForTitle?: string;
      waitForAbsentTitle?: string;
      waitForRemovedTitle?: string;
    },
  ): Promise<MyClaimObservation[]> {
    const session = await this.ensureSession(memberName);
    await this.ensureMyClaimsOpen(session);

    if (
      options?.waitForTitle ||
      options?.waitForAbsentTitle ||
      options?.waitForRemovedTitle
    ) {
      await waitFor(() => {
        const claims = this.readMyClaimsFromContainer(session.container);
        if (
          options.waitForTitle &&
          !claims.some((c) => c.title === options.waitForTitle)
        ) {
          throw new Error(
            `Expected "${options.waitForTitle}" in My Claims for ${memberName}`,
          );
        }
        if (
          options.waitForAbsentTitle &&
          claims.some((c) => c.title === options.waitForAbsentTitle)
        ) {
          throw new Error(
            `Expected "${options.waitForAbsentTitle}" to be absent from My Claims`,
          );
        }
        if (
          options.waitForRemovedTitle &&
          !claims.some(
            (c) =>
              c.title === options.waitForRemovedTitle &&
              c.removedFromRecipientList,
          )
        ) {
          throw new Error(
            `Expected "${options.waitForRemovedTitle}" to be marked removed in My Claims`,
          );
        }
      });
    }

    return this.readMyClaimsFromContainer(session.container);
  }

  async getFamilyViewWishes(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: {
      waitForTitle?: string;
      waitForClaimedTitle?: string;
      waitForUnclaimedTitle?: string;
    },
  ): Promise<FamilyClaimTargetObservation[]> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(observerName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);

    return this.waitForSectionTargets(
      session.container,
      "#wishes .wish-list",
      options,
    );
  }

  async getFamilyViewGiftIdeas(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: {
      waitForTitle?: string;
      waitForClaimedTitle?: string;
      waitForUnclaimedTitle?: string;
    },
  ): Promise<FamilyClaimTargetObservation[]> {
    this.getFamilyId(familyName);
    const session = await this.ensureSession(observerName);
    await this.ensureMemberSelectedInFamilyView(session, recipientName);

    return this.waitForSectionTargets(
      session.container,
      ".secret-panel .wish-list",
      options,
    );
  }

  async observeRecipientSurprisePrivacy(
    recipientName: string,
    familyName: string,
  ): Promise<RecipientSurprisePrivacyObservation> {
    const familyId = this.getFamilyId(familyName);
    const recipient = this.getMemberRecord(recipientName);
    const recipientDb = createModularFirestoreAdapter(
      this.getTestEnv(),
      recipient.uid,
      { email: recipient.email },
    );

    const wishes = await getActiveWishesForRecipient(
      recipient.uid,
      familyId,
      recipientDb,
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
          collection(recipientDb, "giftIdeas"),
          where("familyId", "==", familyId),
          where("recipientId", "==", recipient.uid),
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
          collection(recipientDb, "claims"),
          where("familyId", "==", familyId),
          where("recipientId", "==", recipient.uid),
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

  private async waitForSectionTargets(
    container: HTMLElement,
    listSelector: string,
    options?: {
      waitForTitle?: string;
      waitForClaimedTitle?: string;
      waitForUnclaimedTitle?: string;
    },
  ): Promise<FamilyClaimTargetObservation[]> {
    if (
      options?.waitForTitle ||
      options?.waitForClaimedTitle ||
      options?.waitForUnclaimedTitle
    ) {
      await waitFor(() => {
        const items = this.readClaimTargetsFromSection(container, listSelector);
        if (
          options.waitForTitle &&
          !items.some((i) => i.title === options.waitForTitle)
        ) {
          throw new Error(`Expected "${options.waitForTitle}" to be visible`);
        }
        if (
          options.waitForClaimedTitle &&
          !items.some(
            (i) => i.title === options.waitForClaimedTitle && i.isClaimed,
          )
        ) {
          throw new Error(
            `Expected "${options.waitForClaimedTitle}" to be claimed`,
          );
        }
        if (
          options.waitForUnclaimedTitle &&
          !items.some(
            (i) => i.title === options.waitForUnclaimedTitle && !i.isClaimed,
          )
        ) {
          throw new Error(
            `Expected "${options.waitForUnclaimedTitle}" to be unclaimed`,
          );
        }
      });
    }

    return this.readClaimTargetsFromSection(container, listSelector);
  }

  private readWishListTitles(
    container: HTMLElement,
    listSelector: string,
  ): string[] {
    const list = container.querySelector(listSelector);
    if (!list) return [];
    return Array.from(list.querySelectorAll("article.wish-row")).map((row) => {
      const titleEl = row.querySelector("span[style*='font-weight: 600']");
      return titleEl?.textContent?.trim() ?? "";
    });
  }

  private findRowByTitle(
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

  private readClaimTargetsFromSection(
    container: HTMLElement,
    listSelector: string,
  ): FamilyClaimTargetObservation[] {
    const list = container.querySelector(listSelector);
    if (!list) return [];

    return Array.from(list.querySelectorAll("article.wish-row")).map((row) => {
      const title =
        row
          .querySelector("span[style*='font-weight: 600']")
          ?.textContent?.trim() ?? "";
      const desc = row.querySelector(".wish-desc")?.textContent?.trim();
      const claimBtn = row.querySelector(
        "button.claim",
      ) as HTMLButtonElement | null;
      const btnText = claimBtn?.textContent?.trim() ?? "";
      const conflictNotice =
        row.querySelector(".claim-conflict-notice")?.textContent?.trim() ||
        undefined;

      const isClaimed =
        claimBtn?.classList.contains("claimed") ||
        btnText === "Unclaim" ||
        btnText === "Claimed";
      const claimedByCurrentMember = btnText === "Unclaim";
      const canClaim = Boolean(
        claimBtn && !claimBtn.disabled && btnText === "Claim",
      );
      const canUnclaim = Boolean(
        claimBtn && !claimBtn.disabled && btnText === "Unclaim",
      );

      return {
        title,
        description: desc || undefined,
        isClaimed,
        claimedByCurrentMember,
        canClaim,
        canUnclaim,
        conflictNotice,
      };
    });
  }

  private readMyClaimsFromContainer(
    container: HTMLElement,
  ): MyClaimObservation[] {
    const screen = container.querySelector(".my-claims-screen");
    if (!screen) return [];

    return Array.from(screen.querySelectorAll(".claim-card")).map((card) => {
      const title =
        card.querySelector(".claim-title")?.textContent?.trim() ?? "";
      const desc = card
        .querySelector(".claim-description")
        ?.textContent?.trim();
      const badge =
        card.querySelector(".claim-type-badge")?.textContent?.trim() ?? "";
      const removedFromRecipientList = Boolean(
        card.querySelector(".deleted-warning-pill"),
      );

      return {
        title,
        description: desc || undefined,
        targetType: badge === "Gift idea" ? "giftIdea" : "wish",
        removedFromRecipientList,
      };
    });
  }
}
