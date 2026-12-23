import { NextResponse } from 'next/server';
import {
  findCustomerByEmail,
  isAccountComplete,
  upsertRecoveryCustomerProfile,
  AuthPhoneConflictError,
} from '@/src/lib/auth/customer';
import { hasProvenEmail } from '@/src/lib/auth/emailProof';
import {
  getActiveSignupSessionForEmail,
  readSignupSessionFromRequest,
  submitSignupProfile,
} from '@/src/lib/auth/signupSession';
import { maskEmailForDisplay } from '@/src/lib/auth/loginIdentifier';
import { normaliseEmail } from '@/src/lib/email/address';
import { normaliseIndianPhone } from '@/src/lib/phone';

/** Save name + phone during forgot-password recovery — uses customers table directly. */
export async function POST(request: Request) {
  let body: { email?: string; fullName?: string; phone?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 });
  }

  const email = normaliseEmail(body.email ?? '');
  if (!email) {
    return NextResponse.json({ ok: false, message: 'Invalid email address.' }, { status: 400 });
  }

  const fullName = (body.fullName ?? '').trim();
  const phone = normaliseIndianPhone(body.phone ?? '');
  if (fullName.length < 2) {
    return NextResponse.json(
      { ok: false, message: 'Enter your full name to continue.' },
      { status: 400 },
    );
  }
  if (!phone) {
    return NextResponse.json(
      { ok: false, message: 'Enter a valid 10-digit mobile number.' },
      { status: 400 },
    );
  }

  if (!(await hasProvenEmail(email))) {
    return NextResponse.json(
      {
        ok: false,
        message: 'Your verification expired. Request a new code and try again.',
        needsNewCode: true,
      },
      { status: 401 },
    );
  }

  const cookieSession = await readSignupSessionFromRequest();
  const signupSession =
    cookieSession?.email === email ? cookieSession : await getActiveSignupSessionForEmail(email);

  const existing = await findCustomerByEmail(email);
  if (existing && isAccountComplete(existing)) {
    return NextResponse.json(
      {
        ok: false,
        needsLogin: true,
        message: 'An account already exists with this email. Please Login with your password.',
      },
      { status: 400 },
    );
  }

  try {
    const customer = await upsertRecoveryCustomerProfile({
      email,
      fullName,
      phone: body.phone ?? '',
    });

    if (signupSession?.otpVerified) {
      try {
        await submitSignupProfile({
          sessionId: signupSession.id,
          fullName,
          phone: body.phone ?? '',
        });
      } catch {
        /* customers row is source of truth for recovery */
      }
    }

    return NextResponse.json({
      ok: true,
      email: customer.email,
      fullName: customer.fullName,
      phone: customer.phone,
      needsPassword: true,
    });
  } catch (err) {
    if (err instanceof AuthPhoneConflictError) {
      return NextResponse.json(
        {
          ok: false,
          existingAccountByPhone: true,
          maskedEmail: maskEmailForDisplay(err.linkedEmail),
          message: 'We found an existing account with this phone number.',
        },
        { status: 409 },
      );
    }
    console.error('[auth/forgot-password/profile] failed', {
      email,
      reason: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Could not save your profile. Please try again.',
        retryable: true,
      },
      { status: 500 },
    );
  }
}
