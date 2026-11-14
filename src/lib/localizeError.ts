import type { TFunction } from "i18next";

const messageKeys: Record<string, string> = {
  "Please enter a name.": "auth.enterName",
  "Add meg a neved.": "auth.enterName",
  "Please enter a wish title.": "wishes.enterTitle",
  "Wish title is required.": "wishes.enterTitle",
  "Wish title cannot be empty.": "wishes.enterTitle",
  "No active family selected.": "wishes.noFamily",
  "Wish must belong to a family.": "wishes.noFamily",
  "Failed to save wish.": "wishes.saveFailed",
  "Please enter a gift idea title.": "giftIdeas.enterTitle",
  "Gift idea title is required.": "giftIdeas.enterTitle",
  "Failed to add gift idea.": "giftIdeas.saveFailed",
  "You cannot add a gift idea for yourself.": "giftIdeas.cannotForSelf",
  "Only the creator can delete this gift idea.": "giftIdeas.onlyCreator",
  "Invite not found": "invitations.notFound",
  "This invite was sent to a different email address.":
    "invitations.wrongEmail",
  "This invite has already been accepted.": "invitations.alreadyAccepted",
  "This invite has already been rejected.": "invitations.alreadyDeclined",
  "This invite has been revoked.": "invitations.alreadyRevoked",
  "This invite has expired.": "invitations.alreadyExpired",
  "You are already a member of this family.": "invitations.alreadyFamilyMember",
  "Only an admin can delete the family.": "familySettings.onlyAdminDelete",
  "Member not found in family.": "familySettings.memberNotFound",
  "Only admins can remove other family members.":
    "familySettings.onlyAdminsRemove",
  "Family Admin count must be migrated before changing Admin membership.":
    "familySettings.migrateAdminCount",
  "Cannot remove the last admin from a family.":
    "familySettings.lastAdminRemove",
  "Only admins can manage roles.": "familySettings.onlyAdminsRoles",
  "Family not found.": "familySettings.familyNotFound",
  "Only adult Family Members can have Admin access.":
    "familySettings.adultAdminOnly",
  "Cannot demote the last admin. Families require at least one admin.":
    "familySettings.lastAdminDemote",
  "A new managed child must start with its creating Admin as Guardian.":
    "familySettings.childMustHaveAdminGuardian",
  "Managed child profile not found.": "familySettings.childNotFound",
  "Only admins and existing guardians can manage child guardians.":
    "familySettings.onlyAdminOrGuardian",
  "A child profile must have at least one guardian.":
    "familySettings.guardianRequired",
  "Add Guardian access one Family Member at a time.":
    "familySettings.addGuardianOneAtTime",
  "You cannot claim an item intended for yourself.": "claims.cannotClaimSelf",
  "This item has already been claimed.": "claims.alreadyClaimed",
  "Only the claimant can unclaim this item.": "claims.onlyClaimant",
  "Failed to load claims.": "claims.loadFailed",
  "Failed to unclaim item.": "claims.unclaimFailed",
  "Failed to look up invites.": "setup.lookupError",
  "Not signed in.": "setup.notSignedIn",
  "Failed to create family.": "setup.createFamilyError",
  "Failed to accept invite.": "setup.acceptInviteError",
  "Failed to decline invite.": "setup.declineInviteError",
  "Failed to send invite.": "app.sendInviteFailed",
  "Failed to add child profile.": "app.addChildFailed",
  "Someone else just claimed this item!": "app.claimConflict",
  "Could not update claim. Please try again.": "app.claimUpdateFailed",
  "Failed to refresh invitations.": "invitations.refreshFailed",
  "Invitation declined.": "invitations.declined",
};

export function localizeError(error: unknown, t: TFunction): string {
  const message = error instanceof Error ? error.message : "";
  const authCode = message.match(/auth\/[a-z-]+/)?.[0];
  if (authCode === "auth/invalid-credential")
    return t("auth.invalidCredentials");
  if (authCode === "auth/email-already-in-use")
    return t("auth.emailAlreadyRegistered");
  if (authCode === "auth/weak-password") return t("auth.weakPassword");

  const key = messageKeys[message];
  return key ? t(key) : t("common.unexpectedError");
}
