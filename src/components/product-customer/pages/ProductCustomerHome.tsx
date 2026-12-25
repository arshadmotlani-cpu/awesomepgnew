import Link from 'next/link';
import { ProductEmptyState } from '@/src/components/product-customer/ProductEmptyState';
import type { ProductCustomerContext } from '@/src/services/productCustomerContext';
import { loadPublicWebsitePage } from '@/src/lib/website/loadPublicPage';

type Props = {
  ctx: ProductCustomerContext;
};

export async function ProductCustomerHome({ ctx }: Props) {
  const { document } = await loadPublicWebsitePage('home');
  const hero = document.sections.find((s) => s.type === 'hero');
  const heroProps = hero?.props ?? {};

  return (
    <div className="space-y-10 px-4 py-8">
      <section className="product-hero product-card px-6 py-10 text-center md:px-10">
        {typeof heroProps.heading === 'string' ? (
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{heroProps.heading}</h1>
        ) : null}
        {typeof heroProps.headingAccent === 'string' && heroProps.headingAccent ? (
          <p className="mt-2 text-2xl font-semibold text-[var(--pc-accent)] md:text-3xl">
            {heroProps.headingAccent}
          </p>
        ) : null}
        {typeof heroProps.subheading === 'string' ? (
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[var(--pc-muted)] md:text-base">
            {heroProps.subheading}
          </p>
        ) : null}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/explore" className="product-btn-primary min-w-[10rem]">
            Explore
          </Link>
          <Link href="/contact" className="product-btn-ghost min-w-[10rem]">
            Contact
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Facilities</h2>
        {ctx.facilities.length === 0 ? (
          <ProductEmptyState
            title="Facilities coming soon"
            description="The owner will list facilities here once they are configured in the workspace."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ctx.facilities.slice(0, 4).map((item) => (
              <li key={item.id} className="product-card p-4">
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-sm text-[var(--pc-muted)]">{item.body}</p>
              </li>
            ))}
          </ul>
        )}
        <Link href="/facilities" className="text-sm font-medium text-[var(--pc-accent)]">
          View all facilities →
        </Link>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Services</h2>
        {ctx.services.length === 0 ? (
          <ProductEmptyState
            title="Services coming soon"
            description="Included services will appear here after the owner adds them."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ctx.services.slice(0, 4).map((item) => (
              <li key={item.id} className="product-card p-4">
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-sm text-[var(--pc-muted)]">{item.body}</p>
              </li>
            ))}
          </ul>
        )}
        <Link href="/services" className="text-sm font-medium text-[var(--pc-accent)]">
          View all services →
        </Link>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Properties</h2>
        {ctx.properties.length === 0 ? (
          <ProductEmptyState
            title="No properties listed yet"
            description="Properties appear here and on Explore only after the owner publishes them in Setup."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ctx.properties.slice(0, 4).map((pg) => (
              <li key={pg.id} className="product-card overflow-hidden">
                {pg.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pg.imageUrl} alt="" className="h-32 w-full object-cover" />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-[var(--pc-accent-soft)] text-sm text-[var(--pc-muted)]">
                    No photo yet
                  </div>
                )}
                <div className="p-4">
                  <p className="font-semibold">{pg.name}</p>
                  <p className="text-sm text-[var(--pc-muted)]">
                    {pg.city}, {pg.state}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Link href="/explore" className="product-btn-primary inline-flex">
          Explore properties
        </Link>
      </section>
    </div>
  );
}