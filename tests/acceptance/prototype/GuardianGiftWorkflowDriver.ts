/** Layer 3: Guardian Gift Workflow driver protocol. */

export interface GuardianWishInput {
  title: string;
  description?: string;
}

export interface GuardianWishObservation {
  title: string;
  description?: string;
  isClaimed: boolean;
}

export interface GuardianGiftIdeaObservation {
  title: string;
  description?: string;
  isClaimed: boolean;
}

export interface ChildSurprisePrivacyObservation {
  visibleWishTitles: string[];
  wishesRevealClaimStatus: boolean;
  canSeeGiftIdeas: boolean;
  canSeeClaims: boolean;
}

export interface GuardianGiftWorkflowDriver {
  createFamily(familyName: string, adminName: string): Promise<void>;

  addAdultMember(
    familyName: string,
    memberName: string,
    options?: { isAdmin?: boolean },
  ): Promise<void>;

  createManagedChildProfile(
    actingMember: string,
    familyName: string,
    childName: string,
  ): Promise<void>;

  assignGuardian(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<void>;

  openManagedChildView(
    memberName: string,
    familyName: string,
    childName: string,
  ): Promise<void>;

  createChildWish(
    guardianName: string,
    familyName: string,
    childName: string,
    wish: GuardianWishInput,
  ): Promise<void>;

  editChildWish(
    guardianName: string,
    familyName: string,
    childName: string,
    currentTitle: string,
    updates: GuardianWishInput,
  ): Promise<void>;

  deleteChildWish(
    guardianName: string,
    familyName: string,
    childName: string,
    wishTitle: string,
  ): Promise<void>;

  addGiftIdeaForChild(
    memberName: string,
    familyName: string,
    childName: string,
    idea: GuardianWishInput,
  ): Promise<void>;

  claimChildWish(
    memberName: string,
    familyName: string,
    childName: string,
    wishTitle: string,
  ): Promise<void>;

  claimChildGiftIdea(
    memberName: string,
    familyName: string,
    childName: string,
    ideaTitle: string,
  ): Promise<void>;

  getVisibleWishesForChild(
    observerName: string,
    familyName: string,
    childName: string,
    options?: {
      includeClaimed?: boolean;
      waitForTitle?: string;
      waitForAbsentTitle?: string;
    },
  ): Promise<GuardianWishObservation[]>;

  getVisibleGiftIdeasForChild(
    observerName: string,
    familyName: string,
    childName: string,
    options?: { includeClaimed?: boolean; waitForTitle?: string },
  ): Promise<GuardianGiftIdeaObservation[]>;

  observeChildSurprisePrivacy(
    familyName: string,
    childName: string,
  ): Promise<ChildSurprisePrivacyObservation>;

  cleanup(): Promise<void>;
}
