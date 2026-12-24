import { whatsAppPhoneDigits } from '@/src/lib/kyc/adminWhatsApp';

/** Default owner mobile (10 digits, no country code). */
export const SITE_OWNER_PHONE_LOCAL = '9049163636';

function resolveSiteOwnerPhoneLocal(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_WHATSAPP_PHONE?.trim();
  if (!raw) return SITE_OWNER_PHONE_LOCAL;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return SITE_OWNER_PHONE_LOCAL;
}

/** wa.me / api.whatsapp.com digits — `91` + 10-digit local mobile. */
export function siteWhatsAppPhoneDigits(): string {
  const local = resolveSiteOwnerPhoneLocal();
  return whatsAppPhoneDigits(local) ?? `91${local}`;
}

/** Customer-facing WhatsApp deep link to the site owner. */
export function siteWhatsAppUrl(text?: string): string {
  return whatsAppUrlForPhone(siteWhatsAppPhoneDigits(), text);
}

/** Prefer the PG WhatsApp number, then the PG phone, then the site owner number. */
export function pgWhatsAppUrl(
  input: { contactWhatsapp?: string | null; contactPhone?: string | null },
  text?: string,
): string {
  const digits =
    whatsAppPhoneDigits(input.contactWhatsapp ?? '') ??
    whatsAppPhoneDigits(input.contactPhone ?? '') ??
    siteWhatsAppPhoneDigits();
  return whatsAppUrlForPhone(digits, text);
}

function whatsAppUrlForPhone(digits: string, text?: string): string {
  const base = `https://wa.me/${digits}`;
  const message = text?.trim();
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function pgMapUrl(input: {
  geoLat?: string | null;
  geoLng?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
}): string {
  if (input.geoLat && input.geoLng) {
    return `https://www.google.com/maps?q=${encodeURIComponent(`${input.geoLat},${input.geoLng}`)}`;
  }
  const address = [input.addressLine1, input.addressLine2, input.city, input.state, input.pincode]
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
