/** Layer 3: Family administration driver protocol. */

export interface MemberAdministrationObservation {
  isActiveMember: boolean;
  isAdmin: boolean;
  uiRoleLabel?: string;
}

export interface FamilyActiveObservation {
  isShownAsActive: boolean;
  isSoftDeleted: boolean;
}

export interface LastAdminRejectionObservation {
  uiDisabled: boolean;
  uiReason?: string;
  error?: string;
}

export interface FamilyAdministrationDriver {
  createFamily(familyName: string, adminName: string): Promise<string>;

  addAdultMember(
    familyName: string,
    memberName: string,
    options?: { isAdmin?: boolean },
  ): Promise<void>;

  promoteMemberToAdmin(
    actingAdmin: string,
    targetMember: string,
  ): Promise<void>;

  demoteAdmin(actingAdmin: string, targetMember: string): Promise<void>;

  removeMember(actingAdmin: string, targetMember: string): Promise<void>;

  selfRemoveFromFamily(memberName: string): Promise<void>;

  attemptDemoteLastAdmin(
    actingAdmin: string,
    targetMember: string,
  ): Promise<LastAdminRejectionObservation>;

  attemptRemoveLastAdmin(
    actingAdmin: string,
    targetMember: string,
  ): Promise<LastAdminRejectionObservation>;

  softDeleteFamily(actingAdmin: string): Promise<void>;

  getMemberState(
    familyName: string,
    memberName: string,
    observerName?: string,
  ): Promise<MemberAdministrationObservation>;

  getFamilyActiveState(
    familyName: string,
    observerName: string,
  ): Promise<FamilyActiveObservation>;

  cleanup(): Promise<void>;
}
