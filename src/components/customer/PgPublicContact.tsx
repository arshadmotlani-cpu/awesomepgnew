import { pgMapUrl, pgWhatsAppUrl } from '@/src/lib/siteContact';

type Props = {
  pgName: string;
  description: string | null;
  contactPhone: string | null;
  contactWhatsapp: string | null;
  geoLat: string | null;
  geoLng: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
};

export function PgPublicContact(props: Props) {
  const whatsappHref = pgWhatsAppUrl(
    { contactWhatsapp: props.contactWhatsapp, contactPhone: props.contactPhone },
    `Hi, I would like to know more about ${props.pgName}.`,
  );
  const mapHref = pgMapUrl(props);

  return (
    <section className="mb-6 space-y-3 rounded-[16px] border border-white/10 bg-white/[0.03] p-4">
      {props.description ? <p className="text-sm leading-relaxed text-apg-silver">{props.description}</p> : null}
      <div className="flex flex-wrap gap-2">
        {props.contactPhone ? (
          <a
            href={`tel:${props.contactPhone}`}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-white/15 px-3 py-2 text-sm text-white hover:bg-white/10"
          >
            Call {props.contactPhone}
          </a>
        ) : null}
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[40px] items-center rounded-lg bg-apg-orange px-3 py-2 text-sm font-semibold text-white"
        >
          WhatsApp
        </a>
        <a
          href={mapHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[40px] items-center rounded-lg border border-white/15 px-3 py-2 text-sm text-white hover:bg-white/10"
        >
          Open map
        </a>
        <a
          href={`/enquiry?pg=${encodeURIComponent(props.pgName)}`}
          className="inline-flex min-h-[40px] items-center rounded-lg border border-white/15 px-3 py-2 text-sm text-white hover:bg-white/10"
        >
          Enquire
        </a>
      </div>
    </section>
  );
}
