/** Layer 3: Invite lifecycle driver protocol. */

export interface SentInviteObservation {
  id: string;
  email: string;
  familyName?: string;
  status: string;
  expiresAt?: string;
}

export interface PendingInviteObservation {
  id: string;
  email: string;
  familyName?: string;
  expiresAt?: string;
}

export interface FamilyMembershipObservation {
  isMember: boolean;
  isAdmin: boolean;
  joinedByInviteId?: string | null;
}

export interface SeedInviteParams {
  familyName: string;
  createdByMember: string;
  email: string;
  status?: "pending" | "expired" | "revoked" | "rejected" | "accepted";
}

export interface InviteLifecycleDriver {
  createFamily(
    familyName: string,
    adminMemberName: string,
    adminEmail?: string,
  ): Promise<string>;

  signInWithoutFamily(memberName: string, email: string): Promise<void>;

  sendInvite(adminMemberName: string, toEmail: string): Promise<void>;

  getSentInvites(adminMemberName: string): Promise<SentInviteObservation[]>;

  getPendingInvites(memberName: string): Promise<PendingInviteObservation[]>;

  acceptInvite(memberName: string, familyName: string): Promise<void>;

  rejectInvite(memberName: string, familyName: string): Promise<void>;

  refreshInvites(memberName: string): Promise<void>;

  getSelectedFamily(memberName: string): Promise<string | null>;

  getFamilyMembership(
    familyName: string,
    memberName: string,
  ): Promise<FamilyMembershipObservation>;

  seedInvite(params: SeedInviteParams): Promise<string>;

  attemptAcceptInvite(
    memberName: string,
    inviteId: string,
  ): Promise<{ success: boolean; error?: string }>;

  cleanup(): Promise<void>;
}
