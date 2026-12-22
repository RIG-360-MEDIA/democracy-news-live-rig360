'use client';

// The writing area shared by the Create form and the full-screen editor: every field on the left, the live preview of
// the finished story on the right (below, on a narrow window). Formatting is visible in the body as typed marks:
// "## " heading, **bold**. Pasted formatting is turned into those marks (lib/studio/body-text).

import { useId, useState } from 'react';

import { htmlToBody, plainToBody } from '@/lib/studio/body-text';
import { MANUAL_TOPICS } from '@/lib/studio/topics';

import StoryPreview from './story-preview';
import { uploadImage } from './upload-image';

export interface StoryFields {
  headline: string;
  dek: string;
  authors: string;
  body: string;
  topic: string;
  country: string;
  image_url: string;
  importance: string;
}

const SERIF = 'var(--font-fraunces), Georgia, serif';
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '.04em', color: '#666', textTransform: 'uppercase', marginBottom: 5, display: 'block' };
const field: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid #ddd', borderRadius: 7, fontSize: 13.5, background: '#fff', fontFamily: 'inherit' };
const hint: React.CSSProperties = { fontSize: 11.5, color: '#777', margin: '6px 0 0' };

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
  const [uploading, setUploading] = useState(false);
  const [imgErr, setImgErr] = useState<string | null>(null);

  async function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';                                   // the same file can be chosen again
    if (!file) return;
    setImgErr(null);
    setUploading(true);
    onUploading(true);
    try {
      set('image_url', await uploadImage(file));
    } catch (err) {
      setImgErr('Upload failed: ' + (err instanceof Error ? err.message : 'error'));
    } finally {
      setUploading(false);
      onUploading(false);
    }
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
          <label style={label} htmlFor={`${id}i`}>Image</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <label style={{ position: 'relative', overflow: 'hidden', flexShrink: 0, fontSize: 12.5, fontWeight: 700, padding: '9px 14px', borderRadius: 7, border: '1px solid #c9dcf5', background: '#fff', color: '#1b4b91', cursor: uploading ? 'wait' : 'pointer' }}>
              {uploading ? 'Uploading…' : 'Upload from device'}
              <input type="file" accept="image/*" disabled={uploading} onChange={(e) => void pickImage(e)}
                style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'inherit' }} />
            </label>
            <input id={`${id}i`} style={field} value={f.image_url} onChange={(e) => set('image_url', e.target.value)} placeholder="or paste a link: https://…" />
          </div>
          {imgErr
            ? <p role="alert" style={{ ...hint, color: '#a8141a' }}>{imgErr}</p>
            : <p style={hint}>Uploaded pictures are cropped to 16:9 around the centre and resized to fit the story page.</p>}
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
        <StoryPreview fields={f} />
      </div>
    </div>
  );
}
