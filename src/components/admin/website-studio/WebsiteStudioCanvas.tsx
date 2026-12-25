'use client';

import { WebsitePageRenderer } from '@/src/components/customer/website/WebsitePageRenderer';
import type { PgCardData } from '@/src/components/customer/PgCard';
import type { CustomerPgListRow } from '@/src/db/queries/customer';
import type {
  PublishedWebsiteSnapshot,
  WebsiteBranding,
  WebsiteOffering,
  WebsiteAnnouncement,
  WebsitePageDocument,
} from '@/src/lib/website/types';

type Props = {
  document: WebsitePageDocument;
  branding: WebsiteBranding;
  offerings: WebsiteOffering[];
  announcements: WebsiteAnnouncement[];
  nav: PublishedWebsiteSnapshot['nav'];
  pgs: CustomerPgListRow[];
  featuredPgs: PgCardData[];
  deviceWidth: number;
  pageTitle: string;
};

export function WebsiteStudioCanvas(props: Props) {
  const snapshot: PublishedWebsiteSnapshot = {
    branding: props.branding,
    pages: {},
    nav: props.nav,
    offerings: props.offerings,
    announcements: props.announcements,
  };

  return (
    <div className="overflow-auto rounded-xl border border-white/10 bg-[#0F1419] p-4">
      <div
        className="mx-auto overflow-hidden rounded-2xl border border-white/10 bg-apg-charcoal"
        style={{ width: props.deviceWidth, maxWidth: '100%' }}
      >
        <div className="border-b border-white/10 px-4 py-3 text-xs text-apg-silver">
          Draft canvas · {props.pageTitle} · click a section in Layers to edit
        </div>
        <div className="pointer-events-none select-none">
          <WebsitePageRenderer
            document={props.document}
            snapshot={snapshot}
            pgs={props.pgs}
            featuredPgs={props.featuredPgs}
          />
        </div>
      </div>
    </div>
  );
}