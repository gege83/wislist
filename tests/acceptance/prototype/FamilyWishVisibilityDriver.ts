/** Layer 3: Family Wish Visibility driver protocol. */

export interface WishVisibilityInput {
  title: string;
  description?: string;
}

export interface WishVisibilityObservation {
  title: string;
  description?: string;
}

export interface OfflineIndicatorObservation {
  visible: boolean;
  message?: string;
}

export interface FamilyWishVisibilityDriver {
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
    wish: WishVisibilityInput,
  ): Promise<void>;

  editWish(
    memberName: string,
    familyName: string,
    currentTitle: string,
    updates: WishVisibilityInput,
  ): Promise<void>;

  deleteWish(
    memberName: string,
    familyName: string,
    wishTitle: string,
  ): Promise<void>;

  openMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
  ): Promise<void>;

  getVisibleWishesForMember(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<WishVisibilityObservation[]>;

  loseNetworkConnectivity(memberName: string): Promise<void>;

  restoreNetworkConnectivity(memberName: string): Promise<void>;

  getOfflineIndicator(memberName: string): Promise<OfflineIndicatorObservation>;
}
