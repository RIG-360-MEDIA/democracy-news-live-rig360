'use client';

// Live preview: the REAL story page component, fed from the form, inside an <iframe> so its screen-size rules follow
// the preview's own width (a 1200 px desktop page, or a 390 px phone) and not the Studio window's. Nothing is saved
// or fetched. The iframe is a React portal, so every keystroke shows at once.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { StoryRead, type StorySlot } from '@/components/long-read/story-read';
import { cleanAuthors } from '@/lib/studio/authors-text';
import { toManualDetail } from '@/lib/studio/manual-view';

import type { StoryFields } from './story-editor';

export type ExtraField = 'image_url' | 'image_url_2' | 'image_url_3' | 'pull_quote';

const WIDTHS = { Desktop: 1200, Phone: 390 } as const;
type Device = keyof typeof WIDTHS;

const link = (v: string): string | null => (/^https?:\/\/\S+$/i.test(v.trim()) ? v.trim() : null);

/** A dashed box where an optional part would go. Only ever drawn here: the site passes no `empty` parts. */
function EmptySlot({ field, title }: { field: ExtraField; title: string }) {
  const quote = field === 'pull_quote';
  return (
    <button type="button" data-slot={field}
      style={{ display: 'grid', placeContent: 'center', gap: 4, width: '100%', margin: field === 'image_url' ? '22px 0 0' : '6px 0 26px', padding: 18,
               aspectRatio: quote ? undefined : '16/9', border: '2px dashed #c9c4b8', borderRadius: 6, background: '#faf8f4', color: '#6b675e',
               fontFamily: 'var(--font-jakarta), sans-serif', fontSize: 21, textAlign: 'center', cursor: 'pointer' }}>
      <b>+ {title}</b>
      <span style={{ fontSize: 16 }}>Optional. Readers never see this box.</span>
    </button>
  );
}

const EMPTY_SLOTS: Record<StorySlot, React.ReactNode> = {
  hero: <EmptySlot field="image_url" title="Add image 1 (thumbnail)" />,
  image1: <EmptySlot field="image_url_2" title="Add image 2" />,
  quote: <EmptySlot field="pull_quote" title="Add a quote" />,
  image2: <EmptySlot field="image_url_3" title="Add image 3" />,
};

export default function StoryPreview({ fields, onAdd }: { fields: StoryFields; onAdd: (field: ExtraField) => void }) {
  const f = useDeferredValue(fields);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const [device, setDevice] = useState<Device>('Desktop');

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const story = useMemo(() => ({
    ...toManualDetail('preview', {
      headline: f.headline || 'Your headline',
      dek: f.dek.trim() || null,
      body: f.body.trim() ? f.body : 'The story appears here as you write.',
      topic: f.topic,
      country: f.country || null,
      image_url: link(f.image_url),
      image_url_2: link(f.image_url_2),
      image_url_3: link(f.image_url_3),
      pull_quote: f.pull_quote.trim() || null,
      created_at: new Date(),
    }),
    authors: cleanAuthors(f.authors) || null,
  }), [f]);

  /** Give the empty iframe page the site's fonts, colours and styles. */
  function init(frame: HTMLIFrameElement) {
    const doc = frame.contentDocument;
    if (!doc) return;
    doc.documentElement.className = document.documentElement.className;
    doc.documentElement.setAttribute('data-theme', 'light');
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => doc.head.appendChild(n.cloneNode(true)));
    const own = doc.createElement('style');
    own.textContent = '[aria-label="Reading tip"]{display:none!important}';      // the first-visit tip is not part of the story
    doc.head.appendChild(own);
    setMount(doc.body);
  }

  /** The page's own links and buttons do nothing in the preview; only the empty slots react. */
  function onPreviewClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const slot = (e.target as Element).closest?.('[data-slot]');
    if (slot) onAdd(slot.getAttribute('data-slot') as ExtraField);
  }

  const width = WIDTHS[device];
  const scale = Math.min(1, size.w / width);
  return (
    <section aria-label="Preview" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.04em', color: '#666', textTransform: 'uppercase', flex: 1 }}>
          Preview - as readers will see it
        </span>
        {(Object.keys(WIDTHS) as Device[]).map((d) => (
          <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}
            style={{ fontSize: 11.5, fontWeight: 600, padding: '3px 10px', borderRadius: 999, border: '1px solid #ddd', cursor: 'pointer',
                     background: device === d ? '#1a1a1a' : '#fff', color: device === d ? '#fff' : '#333' }}>
            {d}
          </button>
        ))}
      </div>
      <div ref={box} style={{ flex: 1, minHeight: 0, overflow: 'hidden', border: '1px solid #ddd', borderRadius: 8, background: '#fff' }}>
        {size.w > 0 && (
          <iframe title="Story preview" tabIndex={-1} srcDoc="<!doctype html><html lang='en'><head></head><body></body></html>"
            onLoad={(e) => init(e.currentTarget)}
            style={{ display: 'block', border: 0, width, height: size.h / scale, transform: `scale(${scale})`, transformOrigin: '0 0',
                     marginLeft: (size.w - width * scale) / 2 }} />
        )}
        {mount && createPortal(<div onClickCapture={onPreviewClick}><StoryRead story={story} empty={EMPTY_SLOTS} /></div>, mount)}
      </div>
    </section>
  );
}
