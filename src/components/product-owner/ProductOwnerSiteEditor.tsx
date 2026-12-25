'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  publishWebsitePageAction,
  saveWebsiteBrandingAction,
  saveWebsiteDraftAction,
} from '@/app/(admin)/admin/website/actions';
import type { WebsiteBranding, WebsitePageRecord } from '@/src/lib/website/types';

type Props = {
  branding: WebsiteBranding;
  homePage: WebsitePageRecord;
};

function heroHeadingFromPage(page: WebsitePageRecord): string {
  const hero = page.draft?.sections?.find((s) => s.type === 'hero');
  const heading = hero?.props?.heading;
  return typeof heading === 'string' ? heading : '';
}

function heroSubheadingFromPage(page: WebsitePageRecord): string {
  const hero = page.draft?.sections?.find((s) => s.type === 'hero');
  const sub = hero?.props?.subheading;
  return typeof sub === 'string' ? sub : '';
}

export function ProductOwnerSiteEditor({ branding: initialBranding, homePage }: Props) {
  const [branding, setBranding] = useState(initialBranding);
  const [heading, setHeading] = useState(() => heroHeadingFromPage(homePage));
  const [subheading, setSubheading] = useState(() => heroSubheadingFromPage(homePage));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const draftDocument = useMemo(() => {
    const base = homePage.draft ?? { sections: [] };
    const sections = base.sections.map((section) => {
      if (section.type !== 'hero') return section;
      return {
        ...section,
        props: {
          ...section.props,
          heading,
          subheading,
        },
      };
    });
    return { sections };
  }, [homePage.draft, heading, subheading]);

  function saveDraft() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const draft = await saveWebsiteDraftAction({ slug: 'home', document: draftDocument });
      if (!draft.ok) {
        setError(draft.error ?? 'Could not save draft');
        return;
      }
      setMessage('Draft saved. The public site updates only after you publish.');
    });
  }

  function publish() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const draft = await saveWebsiteDraftAction({ slug: 'home', document: draftDocument });
      if (!draft.ok) {
        setError(draft.error ?? 'Could not save draft');
        return;
      }
      const pub = await publishWebsitePageAction('home');
      if (!pub.ok) {
        setError(pub.error ?? 'Could not publish');
        return;
      }
      setMessage('Published. Visitors will see your changes on the home page.');
    });
  }

  function saveBranding() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await saveWebsiteBrandingAction(branding);
      if (!result.ok) {
        setError(result.error ?? 'Could not save branding');
        return;
      }
      setMessage('Brand colors saved.');
    });
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Home page</h2>
        <p className="mt-1 text-sm text-[var(--po-muted)]">
          Edit the headline visitors see first.{' '}
          <Link href="/admin/website/preview" className="text-[var(--po-accent)] underline">
            Preview draft
          </Link>
        </p>
        <label className="mt-4 block text-sm font-medium">Headline</label>
        <input
          className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
          value={heading}
          onChange={(e) => setHeading(e.target.value)}
        />
        <label className="mt-4 block text-sm font-medium">Introduction</label>
        <textarea
          className="mt-1 min-h-[88px] w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
          value={subheading}
          onChange={(e) => setSubheading(e.target.value)}
        />
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={pending}
            onClick={saveDraft}
            className="rounded-xl border border-[var(--po-border)] bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={publish}
            className="rounded-xl bg-[var(--po-accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            Publish home
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Brand colors</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(
            [
              ['primaryColor', 'Primary'],
              ['accentColor', 'Accent'],
              ['surfaceColor', 'Background'],
              ['textColor', 'Text'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-sm">
              <span className="font-medium">{label}</span>
              <input
                className="mt-1 w-full rounded-lg border border-[var(--po-border)] px-2 py-1.5 text-sm"
                value={branding[key]}
                onChange={(e) => setBranding((b) => ({ ...b, [key]: e.target.value }))}
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={saveBranding}
          className="mt-4 rounded-xl bg-[var(--po-accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          Save branding
        </button>
      </section>

      {message ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</p>
      ) : null}
    </div>
  );
}