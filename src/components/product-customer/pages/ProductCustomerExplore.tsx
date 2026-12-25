'use client';

import { useMemo, useState } from 'react';
import { ProductEmptyState } from '@/src/components/product-customer/ProductEmptyState';
import type { ProductExploreProperty } from '@/src/services/productCustomerContext';

type Props = {
  properties: ProductExploreProperty[];
};

export function ProductCustomerExplore({ properties }: Props) {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');

  const cities = useMemo(() => {
    const set = new Set(properties.map((p) => p.city).filter(Boolean));
    return Array.from(set).sort();
  }, [properties]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return properties.filter((p) => {
      if (city && p.city !== city) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [properties, query, city]);

  return (
    <div className="space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
        <p className="mt-1 text-sm text-[var(--pc-muted)]">
          Search properties when the owner has added them — no sample listings.
        </p>
      </header>

      <div className="product-card space-y-3 p-4">
        <label className="block text-sm font-medium">
          Search
          <input
            className="mt-1 w-full rounded-xl border border-[var(--pc-border)] px-3 py-2 text-sm"
            placeholder="Name or keyword"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          City
          <select
            className="mt-1 w-full rounded-xl border border-[var(--pc-border)] px-3 py-2 text-sm"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {properties.length === 0 ? (
        <ProductEmptyState
          title="No properties yet"
          description="Check back after the owner creates and activates a property in Setup."
        />
      ) : filtered.length === 0 ? (
        <ProductEmptyState
          title="No matches"
          description="Try a different search or clear the city filter."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {filtered.map((pg) => (
            <li key={pg.id} className="product-card overflow-hidden">
              {pg.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pg.imageUrl} alt="" className="h-36 w-full object-cover" />
              ) : (
                <div className="flex h-36 items-center justify-center bg-[var(--pc-accent-soft)] text-sm text-[var(--pc-muted)]">
                  Photo not added
                </div>
              )}
              <div className="p-4">
                <p className="font-semibold">{pg.name}</p>
                <p className="text-sm text-[var(--pc-muted)]">
                  {pg.city}, {pg.state} · {pg.genderPolicy}
                </p>
                {pg.description ? (
                  <p className="mt-2 line-clamp-3 text-sm text-[var(--pc-muted)]">{pg.description}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}