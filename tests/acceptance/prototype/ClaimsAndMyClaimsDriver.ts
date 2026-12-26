/** Layer 3: Claims and My Claims driver protocol. */

export interface ClaimTargetInput {
  title: string;
  description?: string;
}

export interface MyClaimObservation {
  title: string;
  description?: string;
  targetType: "wish" | "giftIdea";
  removedFromRecipientList: boolean;
}

export interface FamilyClaimTargetObservation {
  title: string;
  description?: string;
  isClaimed: boolean;
  claimedByCurrentMember: boolean;
  canClaim: boolean;
  canUnclaim: boolean;
  conflictNotice?: string;
}

export interface RecipientSurprisePrivacyObservation {
  visibleWishTitles: string[];
  wishesRevealClaimStatus: boolean;
  canSeeGiftIdeas: boolean;
  canSeeClaims: boolean;
}

export interface ClaimsAndMyClaimsDriver {
  init(): Promise<void>;
  reset(): Promise<void>;
  cleanup(): Promise<void>;

  createFamily(familyName: string, adminName: string): Promise<void>;

  addAdultMember(
    familyName: string,
    memberName: string,
    options?: { isAdmin?: boolean },
  ): Promise<void>;

  createWish(
    memberName: string,
    familyName: string,
    wish: ClaimTargetInput,
  ): Promise<void>;

  deleteWish(
    memberName: string,
    familyName: string,
    wishTitle: string,
  ): Promise<void>;

  addGiftIdea(
    memberName: string,
    familyName: string,
    recipientName: string,
    idea: ClaimTargetInput,
  ): Promise<void>;

  openMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
  ): Promise<void>;

  openMyClaims(memberName: string): Promise<void>;

  claimWish(
    memberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void>;

  unclaimWishInFamilyView(
    memberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void>;

  claimGiftIdea(
    memberName: string,
    familyName: string,
    recipientName: string,
    ideaTitle: string,
  ): Promise<void>;

  concurrentlyClaimWish(
    firstMemberName: string,
    secondMemberName: string,
    familyName: string,
    recipientName: string,
    wishTitle: string,
  ): Promise<void>;

  unclaimFromMyClaims(memberName: string, title: string): Promise<void>;

  getMyClaims(
    memberName: string,
    options?: {
      waitForTitle?: string;
      waitForAbsentTitle?: string;
      waitForRemovedTitle?: string;
    },
  ): Promise<MyClaimObservation[]>;

  getFamilyViewWishes(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: {
      waitForTitle?: string;
      waitForClaimedTitle?: string;
      waitForUnclaimedTitle?: string;
    },
  ): Promise<FamilyClaimTargetObservation[]>;

  getFamilyViewGiftIdeas(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: {
      waitForTitle?: string;
      waitForClaimedTitle?: string;
      waitForUnclaimedTitle?: string;
    },
  ): Promise<FamilyClaimTargetObservation[]>;

  observeRecipientSurprisePrivacy(
    recipientName: string,
    familyName: string,
  ): Promise<RecipientSurprisePrivacyObservation>;
}
