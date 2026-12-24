'use client';

import { useActionState } from 'react';
import { saveSitePublicContentAction } from '@/app/(admin)/admin/settings/website/actions';

type Props = {
  homepageHeading: string;
  homepageHeadingAccent: string;
  homepageSubheading: string;
  aboutHeading: string;
  aboutBody: string;
};

export function SitePublicContentForm(props: Props) {
  const [state, formAction, pending] = useActionState(
    async (_prev: { ok: boolean; error?: string }, formData: FormData) => saveSitePublicContentAction(formData),
    { ok: false },
  );

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-white/10 bg-[#1A1F27] p-5">
      {state.error ? <p className="text-sm text-rose-300">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-emerald-300">Saved. The public website will show this copy.</p> : null}
      <label className="block text-sm">
        <span className="text-apg-silver">Homepage heading</span>
        <input name="homepageHeading" defaultValue={props.homepageHeading} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-3 py-2 text-white" />
      </label>
      <label className="block text-sm">
        <span className="text-apg-silver">Homepage heading accent</span>
        <input name="homepageHeadingAccent" defaultValue={props.homepageHeadingAccent} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-3 py-2 text-white" />
      </label>
      <label className="block text-sm">
        <span className="text-apg-silver">Homepage subheading</span>
        <textarea name="homepageSubheading" rows={3} defaultValue={props.homepageSubheading} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-3 py-2 text-white" />
      </label>
      <label className="block text-sm">
        <span className="text-apg-silver">About heading</span>
        <input name="aboutHeading" defaultValue={props.aboutHeading} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-3 py-2 text-white" />
      </label>
      <label className="block text-sm">
        <span className="text-apg-silver">About text</span>
        <textarea name="aboutBody" rows={4} defaultValue={props.aboutBody} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0F1419] px-3 py-2 text-white" />
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? 'Saving…' : 'Save website copy'}
      </button>
    </form>
  );
}
