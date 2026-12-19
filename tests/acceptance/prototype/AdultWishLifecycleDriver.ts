/** Layer 3: Adult Wish Lifecycle driver protocol. */

export interface AdultWishInput {
  title: string;
  description?: string;
}

export interface AdultWishObservation {
  title: string;
  description?: string;
}

export interface AdultWishLifecycleDriver {
  init(): Promise<void>;
  reset(): Promise<void>;
  cleanup(): Promise<void>;

  createFamily(familyName: string, adminName: string): Promise<void>;

  addAdultMember(
    familyName: string,
    memberName: string,
    options?: { isAdmin?: boolean },
  ): Promise<void>;

  openMyWishes(memberName: string, familyName: string): Promise<void>;

  openMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
  ): Promise<void>;

  createWish(
    memberName: string,
    familyName: string,
    wish: AdultWishInput,
  ): Promise<void>;

  editWish(
    memberName: string,
    familyName: string,
    currentTitle: string,
    updates: AdultWishInput,
  ): Promise<void>;

  deleteWish(
    memberName: string,
    familyName: string,
    wishTitle: string,
  ): Promise<void>;

  getVisibleMyWishes(
    memberName: string,
    familyName: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<AdultWishObservation[]>;

  getVisibleMemberWishesInFamilyView(
    observerName: string,
    familyName: string,
    recipientName: string,
    options?: { waitForTitle?: string; waitForAbsentTitle?: string },
  ): Promise<AdultWishObservation[]>;
}
