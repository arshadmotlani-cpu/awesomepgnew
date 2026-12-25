'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  createProductPropertyAction,
  saveProductBrandingAction,
  saveProductOfferingAction,
  setProductPropertyListingStatusAction,
} from '@/app/(admin)/admin/setup/actions';
import type { OwnerPropertySummary } from '@/src/services/productOwnerSetup';
import type { WebsiteBranding } from '@/src/lib/website/types';

type Props = {
  branding: WebsiteBranding;
  properties: OwnerPropertySummary[];
};

export function ProductOwnerSetupWizard({ branding: initialBranding, properties }: Props) {
  const router = useRouter();
  const [branding, setBranding] = useState(initialBranding);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [property, setProperty] = useState({
    name: '',
    addressLine1: '',
    city: '',
    state: '',
    pincode: '',
    genderPolicy: 'coed' as 'male' | 'female' | 'coed',
    description: '',
  });

  const [offering, setOffering] = useState({
    title: '',
    body: '',
    category: 'facility' as 'facility' | 'service',
  });

  function saveBranding() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await saveProductBrandingAction(branding);
      if (!res.ok) setError(res.error ?? 'Could not save');
      else setMessage('Contact and branding saved.');
    });
  }

  function addOffering() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await saveProductOfferingAction({
        category: offering.category,
        title: offering.title,
        body: offering.body,
        enabled: true,
        comingSoon: false,
        sortOrder: 0,
        imageUrl: null,
        amenityKey: null,
        emoji: null,
        pgId: null,
      });
      if (!res.ok) setError(res.error ?? 'Could not save');
      else {
        setMessage('Offering saved. It appears on the customer site.');
        setOffering({ title: '', body: '', category: offering.category });
      }
    });
  }

  function createProperty() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await createProductPropertyAction(property);
      if (!res.ok) setError(res.error ?? 'Could not create property');
      else {
        setMessage(`Property created${res.slug ? ` (${res.slug})` : ''}.`);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-5 shadow-sm">
        <h3 className="text-base font-semibold">1 · Branding & contact</h3>
        <p className="mt-1 text-sm text-[var(--po-muted)]">
          Used on Contact and across the customer site. Leave blank until you are ready.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Phone
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={branding.sitePhone ?? ''}
              onChange={(e) => setBranding((b) => ({ ...b, sitePhone: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            Email
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={branding.siteEmail ?? ''}
              onChange={(e) => setBranding((b) => ({ ...b, siteEmail: e.target.value }))}
            />
          </label>
          <label className="text-sm sm:col-span-2">
            WhatsApp (digits, country code)
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={branding.siteWhatsapp ?? ''}
              onChange={(e) => setBranding((b) => ({ ...b, siteWhatsapp: e.target.value }))}
            />
          </label>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={saveBranding}
          className="mt-4 rounded-xl bg-[var(--po-accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          Save contact
        </button>
      </section>

      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-5 shadow-sm">
        <h3 className="text-base font-semibold">2 · First property</h3>
        <p className="mt-1 text-sm text-[var(--po-muted)]">
          Saves as a draft — not visible on Explore until you publish. No rooms or beds yet.
        </p>
        {properties.length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm">
            {properties.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-2 rounded-lg border border-[var(--po-border)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">
                    {p.name} · {p.city}
                  </p>
                  <p className="text-xs text-[var(--po-muted)]">
                    Public listing: {p.publicListingStatus}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.publicListingStatus !== 'published' ? (
                    <button
                      type="button"
                      disabled={pending}
                      className="rounded-lg bg-[var(--po-accent)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      onClick={() => {
                        setMessage(null);
                        setError(null);
                        startTransition(async () => {
                          const res = await setProductPropertyListingStatusAction({
                            pgId: p.id,
                            status: 'published',
                          });
                          if (!res.ok) setError(res.error ?? 'Could not publish');
                          else {
                            setMessage('Property published on Explore.');
                            router.refresh();
                          }
                        });
                      }}
                    >
                      Publish
                    </button>
                  ) : null}
                  {p.publicListingStatus === 'published' ? (
                    <button
                      type="button"
                      disabled={pending}
                      className="rounded-lg border border-[var(--po-border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                      onClick={() => {
                        setMessage(null);
                        setError(null);
                        startTransition(async () => {
                          const res = await setProductPropertyListingStatusAction({
                            pgId: p.id,
                            status: 'unpublished',
                          });
                          if (!res.ok) setError(res.error ?? 'Could not unpublish');
                          else {
                            setMessage('Property removed from Explore.');
                            router.refresh();
                          }
                        });
                      }}
                    >
                      Unpublish
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            Property name
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={property.name}
              onChange={(e) => setProperty((p) => ({ ...p, name: e.target.value }))}
            />
          </label>
          <label className="text-sm sm:col-span-2">
            Address line
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={property.addressLine1}
              onChange={(e) => setProperty((p) => ({ ...p, addressLine1: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            City
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={property.city}
              onChange={(e) => setProperty((p) => ({ ...p, city: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            State
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={property.state}
              onChange={(e) => setProperty((p) => ({ ...p, state: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            Pincode
            <input
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={property.pincode}
              onChange={(e) => setProperty((p) => ({ ...p, pincode: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            Residents
            <select
              className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
              value={property.genderPolicy}
              onChange={(e) =>
                setProperty((p) => ({
                  ...p,
                  genderPolicy: e.target.value as 'male' | 'female' | 'coed',
                }))
              }
            >
              <option value="coed">Co-ed</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={createProperty}
          className="mt-4 rounded-xl border border-[var(--po-border)] bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
        >
          Create property
        </button>
      </section>

      <section className="rounded-2xl border border-[var(--po-border)] bg-[var(--po-surface)] p-5 shadow-sm">
        <h3 className="text-base font-semibold">3 · Facilities & services</h3>
        <div className="mt-4 flex gap-2">
          {(['facility', 'service'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setOffering((o) => ({ ...o, category: cat }))}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                offering.category === cat
                  ? 'bg-[var(--po-accent)] text-white'
                  : 'border border-[var(--po-border)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-sm">
          Title
          <input
            className="mt-1 w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
            value={offering.title}
            onChange={(e) => setOffering((o) => ({ ...o, title: e.target.value }))}
          />
        </label>
        <label className="mt-3 block text-sm">
          Description
          <textarea
            className="mt-1 min-h-[72px] w-full rounded-xl border border-[var(--po-border)] px-3 py-2 text-sm"
            value={offering.body}
            onChange={(e) => setOffering((o) => ({ ...o, body: e.target.value }))}
          />
        </label>
        <button
          type="button"
          disabled={pending}
          onClick={addOffering}
          className="mt-4 rounded-xl bg-[var(--po-accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          Add {offering.category}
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