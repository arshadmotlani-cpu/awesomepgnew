/**
 * Who may accept an invitation for an email that already has an account.
 * An invitation never replaces a password: a link is proof of being invited,
 * not proof of owning the account.
 */
export type InvitationAccountFacts = {
  /** Platform account for the invited email, if any. */
  account: { id: string; status: string; hasPassword: boolean } | null;
  signedInUserId: string | null;
  passwordMatches: boolean;
  isPlatformAdmin: boolean;
  /** Organizations (membership or salon employee record) the account already belongs to. */
  otherOrganizationIds: string[];
  /** A salon employee record for this account sits in another organization. */
  employeeInAnotherOrganization: boolean;
};

export const MIN_INVITE_PASSWORD_LENGTH = 8;

export function invitationAcceptanceError(
  facts: InvitationAccountFacts,
  password: string,
): string | null {
  const tooShort = `Choose a password of at least ${MIN_INVITE_PASSWORD_LENGTH} characters.`;
  const { account } = facts;
  if (!account) return password.length < MIN_INVITE_PASSWORD_LENGTH ? tooShort : null;
  if (account.status === 'suspended') {
    return 'This account is suspended. Ask your administrator.';
  }

  if (account.hasPassword) {
    if (facts.signedInUserId !== account.id && !facts.passwordMatches) {
      return 'An account with this email already exists. Enter its current password to join — your password will not change.';
    }
  } else {
    if (facts.isPlatformAdmin || facts.otherOrganizationIds.length > 0) {
      return 'This email is already linked to another organization. Ask your administrator for help.';
    }
    if (password.length < MIN_INVITE_PASSWORD_LENGTH) return tooShort;
  }

  // Salon roles are held on a single employee record, so it cannot be shared or moved.
  if (facts.employeeInAnotherOrganization) {
    return 'This account already belongs to another salon. Joining a second salon is not supported yet.';
  }
  return null;
}
