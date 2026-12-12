/** Layer 3: Managed Child Profile and Guardianship driver protocol. */

export interface ChildProfileObservation {
  existsInFamily: boolean;
  isVisibleInMemberList: boolean;
  guardianNames: string[];
  displayedGuardianNames?: string[];
  observerCanManageChildWishes: boolean;
}

export interface GuardianRejectionObservation {
  rejected: boolean;
  error?: string;
}

export interface ManagedChildGuardianshipDriver {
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

  removeGuardian(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<void>;

  attemptRemoveLastGuardian(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<GuardianRejectionObservation>;

  attemptAssignGuardianUnauthorized(
    actingMember: string,
    familyName: string,
    childName: string,
    targetAdultName: string,
  ): Promise<GuardianRejectionObservation>;

  getChildProfileState(
    familyName: string,
    childName: string,
    observerName: string,
  ): Promise<ChildProfileObservation>;

  cleanup(): Promise<void>;
}
