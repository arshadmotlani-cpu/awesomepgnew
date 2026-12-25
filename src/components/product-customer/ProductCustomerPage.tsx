import type { CSSProperties } from 'react';
import type { WebsiteBranding, WebsitePageDocument } from '@/src/lib/website/types';

type Props = {
  document: WebsitePageDocument;
  branding: WebsiteBranding;
};

export function ProductCustomerPage({ document, branding }: Props) {
  const hero = document.sections.find((s) => s.visible !== false && s.type === 'hero');
  const rich = document.sections.find((s) => s.visible !== false && s.type === 'rich_text');

  const heroProps = hero?.props ?? {};
  const richProps = rich?.props ?? {};

  return (
    <div
      className="px-4 py-8"
      style={
        {
          '--pc-accent': branding.primaryColor,
          '--pc-bg': branding.surfaceColor,
          '--pc-text': branding.textColor,
        } as CSSProperties
      }
    >
      <section
        className="rounded-3xl px-6 py-10 text-center shadow-sm"
        style={{ background: branding.surfaceColor, color: branding.textColor }}
      >
        {typeof heroProps.heading === 'string' ? (
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{heroProps.heading}</h1>
        ) : null}
        {typeof heroProps.headingAccent === 'string' && heroProps.headingAccent ? (
          <p className="mt-2 text-2xl font-semibold sm:text-3xl" style={{ color: branding.accentColor }}>
            {heroProps.headingAccent}
          </p>
        ) : null}
        {typeof heroProps.subheading === 'string' ? (
          <p className="mx-auto mt-4 max-w-md text-base leading-relaxed opacity-80">{heroProps.subheading}</p>
        ) : null}
        {typeof heroProps.primaryLabel === 'string' && heroProps.primaryLabel ? (
          <a
            href={typeof heroProps.primaryHref === 'string' ? heroProps.primaryHref : '/admin/login'}
            className="mt-8 inline-flex rounded-2xl px-6 py-3 text-sm font-semibold text-white"
            style={{ background: branding.primaryColor }}
          >
            {heroProps.primaryLabel}
          </a>
        ) : null}
      </section>

      {rich ? (
        <section className="mt-8 rounded-2xl border border-[var(--pc-border)] bg-[var(--pc-surface)] p-6">
          {typeof richProps.heading === 'string' ? (
            <h2 className="text-lg font-semibold">{richProps.heading}</h2>
          ) : null}
          {typeof richProps.body === 'string' ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--pc-muted)]">{richProps.body}</p>
          ) : null}
        </section>
      ) : null}

      <section className="mt-8 rounded-2xl border border-dashed border-[var(--pc-border)] p-6 text-center">
        <p className="text-sm font-medium">No properties listed</p>
        <p className="mt-1 text-xs text-[var(--pc-muted)]">
          Listings appear only after you add properties in the owner workspace.
        </p>
      </section>
    </div>
  );
}