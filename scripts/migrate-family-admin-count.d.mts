import type { Firestore } from "firebase-admin/firestore";

export function migrateFamilyAdminCounts(
  firestore: Firestore,
): Promise<{ migrated: number; expiryFieldsMigrated: number }>;
