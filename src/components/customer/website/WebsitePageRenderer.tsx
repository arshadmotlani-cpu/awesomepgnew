import Link from 'next/link';
import { ApgCard } from '@/src/components/customer/design-system/ApgCard';
import { LiveAvailabilityStrip } from '@/src/components/customer/marketing/LiveAvailabilityStrip';
import { PgCard, type PgCardData } from '@/src/components/customer/PgCard';
import { AwesomePgLogo } from '@/src/components/brand/AwesomePgLogo';
import { pgWhatsAppUrl } from '@/src/lib/siteContact';
import { liveAmenityKeysFromPgs, offeringsForPublicGrid } from '@/src/services/websiteStudio';
import type {
  PublishedWebsiteSnapshot,
  WebsitePageDocument,
  WebsiteSection,
} from '@/src/lib/website/types';
import type { CustomerPgListRow } from '@/src/db/queries/customer';

type Props = {
  document: WebsitePageDocument;
  snapshot: PublishedWebsiteSnapshot;
  pgs: CustomerPgListRow[];
  featuredPgs: PgCardData[];
  audience?: 'visitor' | 'resident';
};

function spacingClass(section: WebsiteSection): string {
  if (section.style.spacing === 'compact') return 'py-8 sm:py-10';
  if (section.style.spacing === 'loose') return 'py-16 sm:py-20';
  return 'py-12 sm:py-16';
}

function alignClass(section: WebsiteSection): string {
  if (section.style.align === 'center') return 'text-center';
  if (section.style.align === 'right') return 'text-right';
  return 'text-left';
}

function headingClass(section: WebsiteSection): string {
  if (section.style.typeScale === 'lg') return 'text-3xl font-semibold tracking-tight text-white sm:text-5xl';
  if (section.style.typeScale === 'sm') return 'text-lg font-semibold text-white';
  return 'text-2xl font-semibold tracking-tight text-white sm:text-3xl';
}

function str(props: Record<string, unknown>, key: string, fallback = ''): string {
  return typeof props[key] === 'string' ? (props[key] as string) : fallback;
}

export function WebsitePageRenderer({
  document,
  snapshot,
  pgs,
  featuredPgs,
  audience = 'visitor',
}: Props) {
  const availableBeds = pgs.reduce((n, pg) => n + pg.availableBeds, 0);
  const totalBeds = pgs.reduce((n, pg) => n + pg.totalBeds, 0);
  const liveKeys = liveAmenityKeysFromPgs(pgs);
  const announcements = snapshot.announcements.filter(
    (item) => item.audience === 'all' || item.audience === audience,
  );

  return (
    <div
      className="apg-landing"
      style={{
        ['--website-primary' as string]: snapshot.branding.primaryColor,
        ['--website-accent' as string]: snapshot.branding.accentColor,
      }}
    >
      {document.sections
        .filter((section) => section.visible)
        .map((section) => (
          <section
            key={section.id}
            data-section={section.type}
            className={`${spacingClass(section)} ${alignClass(section)}`}
          >
            <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
              {section.type === 'hero' ? (
                <div className={section.style.align === 'center' ? 'flex flex-col items-center' : ''}>
                  <AwesomePgLogo size={64} priority className="shadow-lg shadow-orange-500/30" />
                  <h1 className={`mt-5 max-w-4xl ${headingClass(section)}`}>
                    {str(section.props, 'heading', 'Awesome PG')}
                    {str(section.props, 'headingAccent') ? (
                      <>
                        <br />
                        <span className="apg-gradient-text">{str(section.props, 'headingAccent')}</span>
                      </>
                    ) : null}
                  </h1>
                  {str(section.props, 'subheading') ? (
                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-apg-silver sm:text-lg">
                      {str(section.props, 'subheading')}
                    </p>
                  ) : null}
                  <div className={`mt-7 flex flex-wrap gap-3 ${section.style.align === 'center' ? 'justify-center' : ''}`}>
                    {str(section.props, 'primaryLabel') ? (
                      <Link
                        href={str(section.props, 'primaryHref', '/explore')}
                        className="apg-glow-btn inline-flex min-h-[48px] items-center justify-center rounded-xl bg-apg-orange px-7 py-3 text-sm font-semibold text-white"
                      >
                        {str(section.props, 'primaryLabel')}
                      </Link>
                    ) : null}
                    {str(section.props, 'secondaryLabel') ? (
                      <Link
                        href={str(section.props, 'secondaryHref', '/login')}
                        className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/20 bg-white/10 px-7 py-3 text-sm font-semibold text-white"
                      >
                        {str(section.props, 'secondaryLabel')}
                      </Link>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {section.type === 'rich_text' ? (
                <div className="max-w-3xl">
                  <h1 className={headingClass(section)}>{str(section.props, 'heading')}</h1>
                  <p className="mt-3 text-apg-silver">{str(section.props, 'body')}</p>
                </div>
              ) : null}

              {section.type === 'live_availability' ? (
                <LiveAvailabilityStrip availableBeds={availableBeds} totalBeds={totalBeds} pgCount={pgs.length} />
              ) : null}

              {section.type === 'featured_pgs' ? (
                <div>
                  <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className={headingClass(section)}>{str(section.props, 'heading', 'Published PGs')}</h2>
                      {str(section.props, 'body') ? <p className="mt-2 text-sm text-apg-silver">{str(section.props, 'body')}</p> : null}
                    </div>
                    <Link href="/pgs" className="text-sm font-semibold text-apg-cyan hover:text-apg-orange">
                      View all PGs →
                    </Link>
                  </div>
                  {featuredPgs.length === 0 ? (
                    <p className="text-sm text-apg-silver">No published PGs are available right now.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                      {featuredPgs.slice(0, Number(section.props.limit) || 6).map((pg) => (
                        <PgCard key={pg.id} pg={pg} />
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {section.type === 'facilities_grid' || section.type === 'services_grid' ? (
                <div>
                  <h2 className={headingClass(section)}>{str(section.props, 'heading')}</h2>
                  {str(section.props, 'body') ? <p className="mt-3 max-w-2xl text-sm text-apg-silver">{str(section.props, 'body')}</p> : null}
                  <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {offeringsForPublicGrid(
                      snapshot.offerings,
                      section.type === 'services_grid' ? 'service' : 'facility',
                      liveKeys,
                    ).map((item) => (
                      <article key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-left">
                        <div className="flex items-start justify-between gap-2">
                          {item.emoji ? (
                            <span className="text-3xl" aria-hidden>
                              {item.emoji}
                            </span>
                          ) : (
                            <span />
                          )}
                          {item.comingSoon ? (
                            <span className="rounded-full border border-apg-cyan/35 bg-apg-cyan/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-apg-cyan">
                              Coming soon
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-4 text-lg font-semibold text-white">{item.title}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-apg-silver">{item.body}</p>
                      </article>
                    ))}
                  </div>
                </div>
              ) : null}

              {section.type === 'faq_steps' ? (
                <div>
                  <h2 className={headingClass(section)}>{str(section.props, 'heading')}</h2>
                  <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {(Array.isArray(section.props.items) ? section.props.items : []).map((item, index) => {
                      const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
                      return (
                        <ApgCard key={`${section.id}-${index}`} tier="card" className="p-5 text-left">
                          <h3 className="text-base font-semibold text-white">{typeof row.title === 'string' ? row.title : ''}</h3>
                          <p className="mt-2 text-sm text-apg-silver">{typeof row.body === 'string' ? row.body : ''}</p>
                        </ApgCard>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {section.type === 'cta_row' ? (
                <div>
                  <h2 className={headingClass(section)}>{str(section.props, 'heading')}</h2>
                  {str(section.props, 'body') ? <p className="mx-auto mt-3 max-w-xl text-sm text-apg-silver">{str(section.props, 'body')}</p> : null}
                  <div className={`mt-6 flex flex-wrap gap-3 ${section.style.align === 'center' ? 'justify-center' : ''}`}>
                    {str(section.props, 'primaryLabel') ? (
                      <Link
                        href={str(section.props, 'primaryHref', '/pgs')}
                        className="apg-glow-btn inline-flex min-h-[44px] items-center rounded-xl bg-apg-orange px-6 py-3 text-sm font-semibold text-white"
                      >
                        {str(section.props, 'primaryLabel')}
                      </Link>
                    ) : null}
                    {str(section.props, 'secondaryLabel') ? (
                      <Link
                        href={str(section.props, 'secondaryHref', '/contact')}
                        className="inline-flex min-h-[44px] items-center rounded-xl border border-white/20 px-6 py-3 text-sm font-semibold text-white"
                      >
                        {str(section.props, 'secondaryLabel')}
                      </Link>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {section.type === 'image_gallery' ? (
                <div>
                  <h2 className={headingClass(section)}>{str(section.props, 'heading')}</h2>
                  <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
                    {(Array.isArray(section.props.images) ? section.props.images : []).map((url) =>
                      typeof url === 'string' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={url} src={url} alt="" className="h-40 w-full rounded-2xl object-cover" />
                      ) : null,
                    )}
                  </div>
                </div>
              ) : null}

              {section.type === 'contact_map' ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {pgs.map((pg) => (
                    <ApgCard key={pg.id} tier="card" className="p-5 text-left">
                      <h3 className="text-base font-semibold text-white">{pg.name}</h3>
                      <p className="mt-1 text-sm text-apg-silver">
                        {pg.city}, {pg.state}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3 text-sm">
                        <Link href={`/pgs/${pg.slug}`} className="text-apg-cyan hover:text-apg-orange">
                          View property
                        </Link>
                        <a
                          href={pgWhatsAppUrl(pg, `Hi, I would like to visit ${pg.name}.`)}
                          className="text-apg-cyan hover:text-apg-orange"
                        >
                          WhatsApp
                        </a>
                      </div>
                    </ApgCard>
                  ))}
                </div>
              ) : null}

              {section.type === 'announcements' ? (
                <div className="space-y-3">
                  {str(section.props, 'heading') ? <h2 className={headingClass(section)}>{str(section.props, 'heading')}</h2> : null}
                  {announcements.length === 0 ? (
                    <p className="text-sm text-apg-silver">No announcements right now.</p>
                  ) : (
                    announcements.map((item) => (
                      <ApgCard key={item.id} tier="card" className="p-4 text-left">
                        <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                        <p className="mt-1 text-sm text-apg-silver">{item.body}</p>
                      </ApgCard>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          </section>
        ))}
    </div>
  );
}
