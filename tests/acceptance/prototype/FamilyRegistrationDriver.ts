/** Layer 3: Family registration driver protocol. */
export interface FamilyRegistrationObservation {
  familyName: string | undefined;
  createdBy: string | undefined;
  adminCount: number | undefined;
  memberName: string | undefined;
  memberIsAdmin: boolean | undefined;
  selectedFamilyId: string | null | undefined;
  familyId: string | undefined;
}

export interface FamilyRegistrationDriver {
  signInWithoutFamily(name: string): Promise<void>;
  createFamily(name: string): Promise<void>;
  observeRegistration(): Promise<FamilyRegistrationObservation>;
  cleanup(): void;
}
