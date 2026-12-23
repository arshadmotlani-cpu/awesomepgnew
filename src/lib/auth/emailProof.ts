/**
 * Has this browser verified a one-time code for an email address?
 *
 * Anyone can type an email, so finding a pending signup or account by address is
 * never proof. Proof is one of the two signed cookies, both issued only after a
 * correct code: the signup session, or the recovery cookie (which survives the
 * cookie clear on /login).
 */
import { isRecoveryVerifiedForEmail } from '@/src/lib/auth/recoverySession';
import { readSignupSessionFromRequest } from '@/src/lib/auth/signupSession';
import { normaliseEmail } from '@/src/lib/email/address';

export async function hasProvenEmail(rawEmail: string): Promise<boolean> {
  const email = normaliseEmail(rawEmail);
  if (!email) return false;
  const session = await readSignupSessionFromRequest();
  if (session?.otpVerified && session.email === email) return true;
  return isRecoveryVerifiedForEmail(email);
}
