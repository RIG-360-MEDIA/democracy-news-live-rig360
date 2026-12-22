'use client';

// The writing area shared by the Create form and the full-screen editor: every field on the left, the live preview of
// the finished story on the right (below, on a narrow window). Formatting is visible in the body as typed marks:
// "## " heading, **bold**. Pasted formatting is turned into those marks (lib/studio/body-text).

import { useId, useRef, useState } from 'react';

import { htmlToBody, plainToBody } from '@/lib/studio/body-text';
import { MANUAL_TOPICS } from '@/lib/studio/topics';

import StoryPreview, { type ExtraField } from './story-preview';
import { uploadImage } from './upload-image';

export interface StoryFields {
  headline: string;
  dek: string;
  authors: string;
  body: string;
  topic: string;
  country: string;
  image_url: string;            // image 1: the thumbnail and the top of the story
  image_url_2: string;          // optional extras
  image_url_3: string;
  pull_quote: string;
  importance: string;
}

const IMAGE_SLOTS = [
  { key: 'image_url', name: '1. Thumbnail', where: 'top of the story and cards' },
  { key: 'image_url_2', name: '2. Image', where: 'after paragraph 1' },
  { key: 'image_url_3', name: '3. Image', where: 'after paragraph 7, or at the end' },
] as const;
type ImageKey = (typeof IMAGE_SLOTS)[number]['key'];

const SERIF = 'var(--font-fraunces), Georgia, serif';
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '.04em', color: '#666', textTransform: 'uppercase', marginBottom: 5, display: 'block' };
const field: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid #ddd', borderRadius: 7, fontSize: 13.5, background: '#fff', fontFamily: 'inherit' };
const hint: React.CSSProperties = { fontSize: 11.5, color: '#777', margin: '6px 0 0' };

const textBtn: React.CSSProperties = { border: 0, background: 'none', padding: 0, fontSize: 11.5, fontWeight: 600, color: '#1b4b91', cursor: 'pointer', fontFamily: 'inherit' };

function pasteBody(e: React.ClipboardEvent<HTMLTextAreaElement>) {
  const html = e.clipboardData.getData('text/html');
  const plain = e.clipboardData.getData('text/plain');
  if (!html && !plain) return;
  const text = (html && htmlToBody(new DOMParser().parseFromString(html, 'text/html').body)) || plainToBody(plain);
  // insertText (not a state write) keeps the browser's own undo: Cmd+Z takes the paste back.
  if (document.execCommand('insertText', false, text)) e.preventDefault();
}

export default function StoryEditor({ fields: f, set, onUploading, previewHeight }: {
  fields: StoryFields;
  set: (key: keyof StoryFields, value: string) => void;
  /** True while a picture is uploading: saving must wait, or the story goes out without it. */
  onUploading: (busy: boolean) => void;
  previewHeight: string;
}) {
  const id = useId();
  const [uploading, setUploading] = useState<ReadonlyArray<ImageKey>>([]);
  const [imgNote, setImgNote] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const quote = useRef<HTMLTextAreaElement>(null);
  const target = useRef<ImageKey | null>(null);           // the slot that was clicked; null = fill the empty ones in order

  function choose(slot: ImageKey | null) {
    if (uploading.length > 0 || !picker.current) return;
    target.current = slot;
    picker.current.multiple = slot === null;
    picker.current.click();
  }

  async function pickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';                                   // the same file can be chosen again
    if (files.length === 0) return;
    const slots = target.current ? [target.current] : IMAGE_SLOTS.map((s) => s.key).filter((k) => !f[k].trim());
    const jobs = files.slice(0, slots.length).map((file, i) => ({ file, slot: slots[i] }));
    const extra = files.length - jobs.length;
    setImgNote(null);
    setUploading(jobs.map((x) => x.slot));
    onUploading(true);
    const failed = (await Promise.all(jobs.map(async ({ file, slot }) => {
      try {
        set(slot, await uploadImage(file));
        return null;
      } catch (err) {
        return `${file.name}: ${err instanceof Error ? err.message : 'error'}`;
      }
    }))).filter(Boolean);
    setUploading([]);
    onUploading(false);
    const notes = [
      failed.length > 0 && `Upload failed. ${failed.join(' ')}`,
      extra > 0 && `A story holds 3 images, so ${extra} of your pictures ${extra === 1 ? 'was' : 'were'} not added. Remove one to make room.`,
    ].filter(Boolean);
    setImgNote(notes.join(' ') || null);
  }

  function onAdd(field: ExtraField) {
    if (field === 'pull_quote') quote.current?.focus();
    else choose(field);
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))', gap: 24, alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: 14, minWidth: 0 }}>
        <div>
          <label style={label} htmlFor={`${id}h`}>Headline</label>
          <input id={`${id}h`} style={{ ...field, fontFamily: SERIF, fontSize: 20, fontWeight: 600 }} value={f.headline}
            onChange={(e) => set('headline', e.target.value)} placeholder="The story headline" />
        </div>
        <div>
          <label style={label} htmlFor={`${id}d`}>Strap</label>
          <input id={`${id}d`} style={{ ...field, fontStyle: 'italic' }} value={f.dek} onChange={(e) => set('dek', e.target.value)}
            placeholder="Optional one-line summary under the headline" />
        </div>
        <div>
          <label style={label} htmlFor={`${id}b`}>Body</label>
          <textarea id={`${id}b`} style={{ ...field, display: 'block', minHeight: 380, resize: 'vertical', lineHeight: 1.65, fontSize: 14.5, fontFamily: SERIF }}
            value={f.body} onChange={(e) => set('body', e.target.value)} onPaste={pasteBody}
            placeholder={'Write or paste the story. Leave an empty line between paragraphs.\n\n## A heading\n\nA sentence with **bold words** in it.'} />
          <p style={hint}><b>## </b>at the start of a line makes a heading. <b>**words**</b> makes bold. Pasted headings and bold get these marks automatically.</p>
        </div>
        <div>
          <label style={label} htmlFor={`${id}q`}>Quote <span style={{ fontWeight: 500, textTransform: 'none' }}>(optional, shown large after paragraph 3)</span></label>
          <textarea id={`${id}q`} ref={quote} rows={2} maxLength={400} style={{ ...field, display: 'block', resize: 'vertical', fontFamily: SERIF, fontStyle: 'italic' }}
            value={f.pull_quote} onChange={(e) => set('pull_quote', e.target.value)} placeholder="A strong line from the story" />
        </div>
        <div role="group" aria-label="Images">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <span style={{ ...label, margin: 0, flex: 1 }}>Images <span style={{ fontWeight: 500, textTransform: 'none' }}>(2 and 3 are optional)</span></span>
            <button type="button" onClick={() => choose(null)} disabled={uploading.length > 0}
              style={{ fontSize: 12.5, fontWeight: 700, padding: '8px 14px', borderRadius: 7, border: '1px solid #c9dcf5', background: '#fff', color: '#1b4b91', cursor: 'pointer', fontFamily: 'inherit' }}>
              {uploading.length > 0 ? 'Uploading…' : 'Upload images'}
            </button>
            <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => void pickImages(e)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
            {IMAGE_SLOTS.map(({ key, name, where }, i) => {
              const url = f[key].trim();
              const prev = i > 0 ? IMAGE_SLOTS[i - 1].key : null;
              return (
                <div key={key}>
                  <button type="button" onClick={() => choose(key)} aria-label={`${url ? 'Replace' : 'Upload'} ${name}`} disabled={uploading.length > 0}
                    style={{ display: 'grid', placeItems: 'center', width: '100%', aspectRatio: '16/9', padding: 0, overflow: 'hidden', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
                             border: url ? '1px solid #ddd' : '2px dashed #c9c4b8', background: '#faf8f4', color: '#6b675e', fontSize: 12.5, fontWeight: 600 }}>
                    {uploading.includes(key) ? 'Uploading…' : /^https?:\/\//i.test(url)
                      // eslint-disable-next-line @next/next/no-img-element -- editor preview of an arbitrary URL
                      ? <img key={url} src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : '+ Add'}
                  </button>
                  <div style={{ fontSize: 11.5, margin: '6px 0' }}><b>{name}</b><br /><span style={{ color: '#777' }}>{where}</span></div>
                  <input style={{ ...field, padding: '6px 8px', fontSize: 11.5 }} aria-label={`Link for ${name}`} value={f[key]}
                    onChange={(e) => set(key, e.target.value)} placeholder="or paste a link" />
                  {url && (
                    <div style={{ display: 'flex', gap: 10, marginTop: 5 }}>
                      {prev && <button type="button" style={textBtn} onClick={() => { set(prev, f[key]); set(key, f[prev]); }}>← Move up</button>}
                      <button type="button" style={{ ...textBtn, color: '#a8141a' }} onClick={() => set(key, '')}>Remove</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {imgNote
            ? <p role="alert" style={{ ...hint, color: '#a8141a' }}>{imgNote}</p>
            : <p style={hint}>Choose up to 3 pictures at once: they fill the empty places in order. Each is cropped to 16:9 around its centre.</p>}
        </div>
        <div>
          <label style={label} htmlFor={`${id}a`}>Authors</label>
          <input id={`${id}a`} style={field} value={f.authors} onChange={(e) => set('authors', e.target.value)} placeholder="Democracy News Live Desk" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <div>
            <label style={label} htmlFor={`${id}t`}>Topic</label>
            <select id={`${id}t`} style={field} value={f.topic} onChange={(e) => set('topic', e.target.value)}>
              {MANUAL_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label style={label} htmlFor={`${id}c`}>Country</label>
            <input id={`${id}c`} style={field} value={f.country} maxLength={2} placeholder="IN"
              onChange={(e) => set('country', e.target.value.toUpperCase().slice(0, 2))} />
          </div>
          <div>
            <label style={label} htmlFor={`${id}n`}>Importance (0-100)</label>
            <input id={`${id}n`} style={field} type="number" min={0} max={100} value={f.importance} onChange={(e) => set('importance', e.target.value)} />
          </div>
        </div>
      </div>
      <div style={{ position: 'sticky', top: 0, height: previewHeight, minHeight: 420, minWidth: 0 }}>
        <StoryPreview fields={f} onAdd={onAdd} />
      </div>
    </div>
  );
}
