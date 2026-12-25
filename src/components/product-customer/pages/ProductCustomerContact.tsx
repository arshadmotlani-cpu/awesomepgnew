import Link from 'next/link';
import { ProductEmptyState } from '@/src/components/product-customer/ProductEmptyState';
import type { WebsiteBranding } from '@/src/lib/website/types';

type Props = {
  branding: WebsiteBranding;
};

export function ProductCustomerContact({ branding }: Props) {
  const phone = branding.sitePhone?.trim();
  const email = branding.siteEmail?.trim();
  const whatsapp = branding.siteWhatsapp?.trim();
  const hasContact = Boolean(phone || email || whatsapp);

  return (
    <div className="space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Contact</h1>
        <p className="mt-1 text-sm text-[var(--pc-muted)]">
          Reach the team using the details the owner configured — we never invent contact information.
        </p>
      </header>

      {!hasContact ? (
        <ProductEmptyState
          title="Contact details not set"
          description="Ask the owner to add phone, email, or WhatsApp in Setup → Branding & contact."
        />
      ) : (
        <ul className="product-card divide-y divide-[var(--pc-border)]">
          {phone ? (
            <li className="flex flex-col gap-1 p-5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--pc-muted)]">
                Phone
              </span>
              <a href={`tel:${phone}`} className="text-lg font-medium text-[var(--pc-accent)]">
                {phone}
              </a>
            </li>
          ) : null}
          {email ? (
            <li className="flex flex-col gap-1 p-5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--pc-muted)]">
                Email
              </span>
              <a href={`mailto:${email}`} className="text-lg font-medium text-[var(--pc-accent)]">
                {email}
              </a>
            </li>
          ) : null}
          {whatsapp ? (
            <li className="flex flex-col gap-1 p-5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--pc-muted)]">
                WhatsApp
              </span>
              <Link
                href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
                className="text-lg font-medium text-[var(--pc-accent)]"
                target="_blank"
                rel="noopener noreferrer"
              >
                Message on WhatsApp
              </Link>
            </li>
          ) : null}
        </ul>
      )}
    </div>
  );
}