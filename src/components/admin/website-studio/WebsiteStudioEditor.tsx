'use client';

import { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  type DragEndEvent,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  publishWebsitePageAction,
  saveWebsiteAnnouncementAction,
  saveWebsiteBrandingAction,
  saveWebsiteDraftAction,
  saveWebsiteNavAction,
  saveWebsiteOfferingAction,
  uploadWebsiteImageAction,
} from '@/app/(admin)/admin/website/actions';
import { newWebsiteSection, WEBSITE_SECTION_CATALOG } from '@/src/lib/website/sectionCatalog';
import type {
  WebsiteAnnouncement,
  WebsiteBranding,
  WebsiteNavItem,
  WebsiteOffering,
  WebsitePageDocument,
  WebsitePageRecord,
  WebsiteSection,
} from '@/src/lib/website/types';

type Device = 'desktop' | 'tablet' | 'mobile';

type Props = {
  canPublish: boolean;
  branding: WebsiteBranding;
  pages: WebsitePageRecord[];
  nav: WebsiteNavItem[];
  offerings: WebsiteOffering[];
  announcements: WebsiteAnnouncement[];
};

function SortableSectionRow({
  section,
  selected,
  onSelect,
}: {
  section: WebsiteSection;
  selected: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: section.id });
  return (
    <button
      type="button"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${
        selected ? 'border-apg-orange bg-apg-orange/15 text-white' : 'border-white/10 text-apg-silver'
      }`}
      onClick={onSelect}
      {...attributes}
      {...listeners}
    >
      <span>{section.type}</span>
      <span>{section.visible ? 'Shown' : 'Hidden'}</span>
    </button>
  );
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function WebsiteStudioEditor(props: Props) {
  const [pages, setPages] = useState(props.pages);
  const [slug, setSlug] = useState(props.pages[0]?.slug ?? 'home');
  const [branding, setBranding] = useState(props.branding);
  const [nav, setNav] = useState(props.nav);
  const [offerings, setOfferings] = useState(props.offerings);
  const [announcements, setAnnouncements] = useState(props.announcements);
  const [selectedId, setSelectedId] = useState<string | null>(props.pages[0]?.draft.sections[0]?.id ?? null);
  const [device, setDevice] = useState<Device>('desktop');
  const [history, setHistory] = useState<WebsitePageDocument[]>([]);
  const [future, setFuture] = useState<WebsitePageDocument[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const page = pages.find((item) => item.slug === slug) ?? pages[0];
  const document = page?.draft ?? { sections: [] };
  const selected = document.sections.find((section) => section.id === selectedId) ?? document.sections[0];
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const canvasWidth = device === 'mobile' ? 390 : device === 'tablet' ? 768 : 1120;

  function commit(next: WebsitePageDocument) {
    if (!page) return;
    setHistory((prev) => [...prev.slice(-29), document]);
    setFuture([]);
    setPages((prev) => prev.map((item) => (item.slug === page.slug ? { ...item, draft: next } : item)));
  }

  function updateSelected(patch: Partial<WebsiteSection>) {
    if (!selected) return;
    commit({
      sections: document.sections.map((section) =>
        section.id === selected.id ? { ...section, ...patch, props: patch.props ?? section.props, style: patch.style ?? section.style } : section,
      ),
    });
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = document.sections.findIndex((section) => section.id === active.id);
    const newIndex = document.sections.findIndex((section) => section.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    commit({ sections: arrayMove(document.sections, oldIndex, newIndex) });
  }

  const previewHref = useMemo(() => `/admin/website/preview?page=${encodeURIComponent(slug)}&device=${device}`, [slug, device]);

  return (
    <div className="flex min-h-[70vh] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#1A1F27] p-3">
        <button
          type="button"
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white disabled:opacity-40"
          disabled={history.length === 0}
          onClick={() => {
            const previous = history[history.length - 1];
            if (!previous || !page) return;
            setHistory((prev) => prev.slice(0, -1));
            setFuture((prev) => [document, ...prev]);
            setPages((prevPages) => prevPages.map((item) => (item.slug === page.slug ? { ...item, draft: previous } : item)));
          }}
        >
          Undo
        </button>
        <button
          type="button"
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white disabled:opacity-40"
          disabled={future.length === 0}
          onClick={() => {
            const next = future[0];
            if (!next || !page) return;
            setFuture((prev) => prev.slice(1));
            setHistory((prev) => [...prev, document]);
            setPages((prevPages) => prevPages.map((item) => (item.slug === page.slug ? { ...item, draft: next } : item)));
          }}
        >
          Redo
        </button>
        {(['desktop', 'tablet', 'mobile'] as Device[]).map((item) => (
          <button
            key={item}
            type="button"
            className={`rounded-lg px-3 py-1.5 text-xs ${device === item ? 'bg-apg-orange text-white' : 'border border-white/10 text-apg-silver'}`}
            onClick={() => setDevice(item)}
          >
            {item}
          </button>
        ))}
        {props.canPublish ? (
          <>
            <button
              type="button"
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white"
              onClick={async () => {
                const result = await saveWebsiteDraftAction({ slug, document });
                setError(result.error ?? null);
                setMessage(result.ok ? 'Draft saved. The public site is unchanged until you publish.' : null);
              }}
            >
              Save draft
            </button>
            <a href={previewHref} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white">
              Preview
            </a>
            <button
              type="button"
              className="rounded-lg bg-apg-orange px-3 py-1.5 text-xs font-semibold text-white"
              onClick={async () => {
                const saved = await saveWebsiteDraftAction({ slug, document });
                if (!saved.ok) {
                  setError(saved.error ?? 'Could not save draft.');
                  return;
                }
                const result = await publishWebsitePageAction(slug);
                setError(result.error ?? null);
                setMessage(result.ok ? 'Published. Visitors now see this page.' : null);
              }}
            >
              Publish
            </button>
          </>
        ) : null}
        {message ? <p className="text-xs text-emerald-300">{message}</p> : null}
        {error ? <p className="text-xs text-rose-300">{error}</p> : null}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        <aside className="space-y-3 rounded-xl border border-white/10 bg-[#1A1F27] p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-apg-orange">Pages</p>
          {pages.map((item) => (
            <button
              key={item.slug}
              type="button"
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${slug === item.slug ? 'bg-white/10 text-white' : 'text-apg-silver'}`}
              onClick={() => {
                setSlug(item.slug);
                setSelectedId(item.draft.sections[0]?.id ?? null);
                setHistory([]);
                setFuture([]);
              }}
            >
              {item.title}
            </button>
          ))}
          {props.canPublish ? (
            <>
              <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-apg-orange">Add section</p>
              {WEBSITE_SECTION_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-apg-silver hover:bg-white/5"
                  onClick={() => {
                    const section = newWebsiteSection(item.type);
                    commit({ sections: [...document.sections, section] });
                    setSelectedId(section.id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </>
          ) : null}
          <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-apg-orange">Layers</p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={document.sections.map((section) => section.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {document.sections.map((section) => (
                  <SortableSectionRow
                    key={section.id}
                    section={section}
                    selected={selected?.id === section.id}
                    onSelect={() => setSelectedId(section.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </aside>

        <div className="overflow-auto rounded-xl border border-white/10 bg-[#0F1419] p-4">
          <div className="mx-auto overflow-hidden rounded-2xl border border-white/10 bg-apg-charcoal" style={{ width: canvasWidth, maxWidth: '100%' }}>
            <div className="border-b border-white/10 px-4 py-3 text-xs text-apg-silver">Draft canvas · {page?.title}</div>
            <div className="space-y-4 p-4">
              {document.sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setSelectedId(section.id)}
                  className={`block w-full rounded-xl border p-4 text-left ${
                    selected?.id === section.id ? 'border-apg-orange' : 'border-white/10'
                  } ${section.visible ? '' : 'opacity-40'}`}
                >
                  <p className="text-[10px] uppercase tracking-wider text-apg-orange">{section.type}</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {str(section.props.heading) || str(section.props.headingAccent) || section.type}
                  </p>
                  <p className="mt-1 text-xs text-apg-silver">
                    {str(section.props.subheading) || str(section.props.body) || 'Live operational data renders on preview and the public site.'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-4 rounded-xl border border-white/10 bg-[#1A1F27] p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-apg-orange">Properties</p>
          {selected && props.canPublish ? (
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 text-apg-silver">
                <input
                  type="checkbox"
                  checked={selected.visible}
                  onChange={(event) => updateSelected({ visible: event.target.checked })}
                />
                Visible
              </label>
              {['heading', 'headingAccent', 'subheading', 'body', 'primaryLabel', 'primaryHref', 'secondaryLabel', 'secondaryHref'].map((key) =>
                key in selected.props || ['hero', 'rich_text', 'cta_row', 'featured_pgs', 'facilities_grid', 'services_grid', 'faq_steps', 'contact_map', 'announcements', 'image_gallery', 'live_availability'].includes(selected.type) ? (
                  selected.type === 'live_availability' && key !== 'heading' ? null : (
                    <label key={key} className="block text-apg-silver">
                      {key}
                      <input
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-2 py-1.5 text-white"
                        value={str(selected.props[key])}
                        onChange={(event) => updateSelected({ props: { ...selected.props, [key]: event.target.value } })}
                      />
                    </label>
                  )
                ) : null,
              )}
              <label className="block text-apg-silver">
                Align
                <select
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-2 py-1.5 text-white"
                  value={selected.style.align}
                  onChange={(event) =>
                    updateSelected({ style: { ...selected.style, align: event.target.value as WebsiteSection['style']['align'] } })
                  }
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <button
                type="button"
                className="text-rose-300"
                onClick={() => commit({ sections: document.sections.filter((section) => section.id !== selected.id) })}
              >
                Remove section
              </button>
            </div>
          ) : (
            <p className="text-xs text-apg-silver">Select a section to edit approved properties.</p>
          )}

          {props.canPublish ? (
            <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
              <p className="font-semibold text-white">Branding</p>
              {(['primaryColor', 'accentColor', 'surfaceColor', 'textColor', 'siteWhatsapp', 'sitePhone', 'siteEmail'] as const).map((key) => (
                <label key={key} className="block text-apg-silver">
                  {key}
                  <input
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-2 py-1.5 text-white"
                    value={branding[key] ?? ''}
                    onChange={(event) => setBranding({ ...branding, [key]: event.target.value })}
                  />
                </label>
              ))}
              <button
                type="button"
                className="rounded-lg border border-white/10 px-3 py-1.5 text-white"
                onClick={async () => {
                  const result = await saveWebsiteBrandingAction(branding);
                  setError(result.error ?? null);
                  setMessage(result.ok ? 'Branding saved.' : null);
                }}
              >
                Save branding
              </button>
            </div>
          ) : null}

          {props.canPublish ? (
            <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
              <p className="font-semibold text-white">Navigation</p>
              {nav.map((item, index) => (
                <div key={item.id} className="grid grid-cols-2 gap-1">
                  <input
                    className="rounded border border-white/10 bg-[#0F1419] px-2 py-1 text-white"
                    value={item.label}
                    onChange={(event) =>
                      setNav(nav.map((row, i) => (i === index ? { ...row, label: event.target.value } : row)))
                    }
                  />
                  <input
                    className="rounded border border-white/10 bg-[#0F1419] px-2 py-1 text-white"
                    value={item.href}
                    onChange={(event) =>
                      setNav(nav.map((row, i) => (i === index ? { ...row, href: event.target.value } : row)))
                    }
                  />
                </div>
              ))}
              <button
                type="button"
                className="rounded-lg border border-white/10 px-3 py-1.5 text-white"
                onClick={async () => {
                  const result = await saveWebsiteNavAction(nav);
                  setError(result.error ?? null);
                  setMessage(result.ok ? 'Navigation saved.' : null);
                }}
              >
                Save navigation
              </button>
            </div>
          ) : null}

          <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
            <p className="font-semibold text-white">Offerings</p>
            {offerings.map((item) => (
              <div key={item.id} className="rounded-lg border border-white/10 p-2">
                <input
                  className="w-full rounded border border-white/10 bg-[#0F1419] px-2 py-1 text-white"
                  value={item.title}
                  onChange={(event) =>
                    setOfferings(offerings.map((row) => (row.id === item.id ? { ...row, title: event.target.value } : row)))
                  }
                />
                <textarea
                  className="mt-1 w-full rounded border border-white/10 bg-[#0F1419] px-2 py-1 text-white"
                  value={item.body}
                  onChange={(event) =>
                    setOfferings(offerings.map((row) => (row.id === item.id ? { ...row, body: event.target.value } : row)))
                  }
                />
                <button
                  type="button"
                  className="mt-1 text-apg-cyan"
                  onClick={async () => {
                    const result = await saveWebsiteOfferingAction(item);
                    setError(result.error ?? null);
                    setMessage(result.ok ? 'Offering saved.' : null);
                  }}
                >
                  Save offering
                </button>
              </div>
            ))}
          </div>

          {props.canPublish ? (
            <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
              <p className="font-semibold text-white">Announcements</p>
              {announcements.map((item) => (
                <div key={item.id} className="rounded-lg border border-white/10 p-2 text-apg-silver">
                  {item.title}
                </div>
              ))}
              <button
                type="button"
                className="rounded-lg border border-white/10 px-3 py-1.5 text-white"
                onClick={async () => {
                  const result = await saveWebsiteAnnouncementAction({
                    audience: 'all',
                    title: 'New announcement',
                    body: 'Update this announcement in Website Studio.',
                    enabled: true,
                    startsAt: null,
                    endsAt: null,
                  });
                  setError(result.error ?? null);
                  setMessage(result.ok ? 'Announcement added. Refresh to edit it.' : null);
                }}
              >
                Add announcement
              </button>
              <label className="block text-apg-silver">
                Upload image
                <input
                  type="file"
                  accept="image/*"
                  className="mt-1 block w-full text-xs"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const formData = new FormData();
                    formData.set('file', file);
                    const result = await uploadWebsiteImageAction(formData);
                    setError(result.error ?? null);
                    setMessage(result.ok ? `Uploaded ${result.url}` : null);
                  }}
                />
              </label>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
