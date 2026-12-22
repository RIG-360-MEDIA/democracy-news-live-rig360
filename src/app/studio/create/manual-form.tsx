'use client';

// Manual authoring form (Door A) — an editor hand-writes a story that bypasses the generator.
//   Save draft  → kept for later (status DRAFT, never on the site) in the Drafts section, where it opens in
//                 the full-screen editor (Save draft / Publish); the form clears for the next story.
//   Publish     → live now.
// Unsaved typing is mirrored to this browser's localStorage, so leaving the page does not lose it.

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import StoryEditor, { type StoryFields } from './story-editor';

const EMPTY: StoryFields = {
  headline: '',
  dek: '',
  authors: '',
  body: '',
  topic: 'OTHER',
  country: '',
  image_url: '',
  image_url_2: '',
  image_url_3: '',
  pull_quote: '',
  importance: '40',
};

const BACKUP_KEY = 'dnl-create-unsaved';

function readBackup(): StoryFields | null {
  try {
    const raw = window.localStorage.getItem(BACKUP_KEY);
    return raw ? (JSON.parse(raw) as StoryFields) : null;
  } catch {
    return null;
  }
}

function writeBackup(v: StoryFields | null): void {
  try {
    if (v) window.localStorage.setItem(BACKUP_KEY, JSON.stringify(v));
    else window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* private window / storage blocked: the form still works, just without the backup */
  }
}

export default function ManualForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<StoryFields>(EMPTY);
  const [busy, setBusy] = useState<null | 'publish' | 'draft'>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const restored = useRef(false);

  // Bring back unsaved typing from a previous visit.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const b = readBackup();
    if (!b || JSON.stringify({ ...EMPTY, ...b }) === JSON.stringify(EMPTY)) return;
    setForm({ ...EMPTY, ...b });
    setNote('Restored text you had not saved yet.');
  }, []);

  function set(key: keyof StoryFields, value: string) {
    setForm((f) => {
      const next = { ...f, [key]: value };
      writeBackup(next);
      return next;
    });
  }

  function payload() {
    return {
      headline: form.headline,
      dek: form.dek,
      authors: form.authors,
      topic: form.topic,
      country: form.country,
      image_url: form.image_url,
      image_url_2: form.image_url_2,
      image_url_3: form.image_url_3,
      pull_quote: form.pull_quote,
      importance: Number(form.importance),
    };
  }

  async function call(url: string, method: 'POST' | 'PATCH', body: Record<string, unknown>) {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    if (!r.ok || j?.ok === false) throw new Error(j?.error?.message ?? String(r.status));
    return j?.data as { id?: string } | undefined;
  }

  async function saveDraft() {
    setErr(null);
    setNote(null);
    if (!form.headline.trim()) {
      setErr('Give the draft a headline first.');
      return;
    }
    setBusy('draft');
    try {
      await call('/api/studio/create', 'POST', { ...payload(), body: form.body, draft: true });
      writeBackup(null);
      setForm(EMPTY);                                   // the form is for a NEW story; the draft is kept in Drafts
      setNote('Saved to Drafts below - it is not on the site. Open it there to keep writing or to publish.');
      start(() => router.refresh());
    } catch (e) {
      setErr('Save failed: ' + (e instanceof Error ? e.message : 'error'));
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    setErr(null);
    setNote(null);
    if (!form.headline.trim()) {
      setErr('Headline is required.');
      return;
    }
    if (!form.body.trim()) {
      setErr('Body is required.');
      return;
    }
    setBusy('publish');
    try {
      await call('/api/studio/create', 'POST', { ...payload(), body: form.body });
      writeBackup(null);
      setForm(EMPTY);
      setNote('Published - it is live on the site now.');
      start(() => router.refresh());
    } catch (e) {
      setErr('Publish failed: ' + (e instanceof Error ? e.message : 'error'));
    } finally {
      setBusy(null);
    }
  }

  const secondary: React.CSSProperties = {
    fontSize: 12.5,
    fontWeight: 700,
    padding: '9px 14px',
    borderRadius: 7,
    border: '1px solid #c9dcf5',
    background: '#fff',
    color: '#1b4b91',
    cursor: busy ? 'default' : 'pointer',
    whiteSpace: 'nowrap',
  };

  const locked = busy !== null || pending || uploading;

  return (
    // Wider than the page column (to the window's edge, max 1760 px): the form and the preview sit side by side.
    <div style={{ border: '1px solid #eee', borderRadius: 8, background: '#fff', padding: 18, marginInline: 'min(0px, calc(50% - min(880px, 48vw)))' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: '#888' }}>NEW STORY</span>
        <span style={{ flex: 1 }} />
      </div>

      <div style={{ marginBottom: 16 }}>
        <StoryEditor fields={form} set={set} onUploading={setUploading} previewHeight="min(860px, calc(100vh - 40px))" />
      </div>

      {err && <p style={{ color: '#a8141a', fontSize: 12.5, marginBottom: 12 }}>{err}</p>}
      {note && !err && <p style={{ color: '#2e7d32', fontSize: 12.5, marginBottom: 12 }}>{note}</p>}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          onClick={publish}
          disabled={locked}
          style={{
            fontSize: 13,
            fontWeight: 700,
            padding: '10px 20px',
            borderRadius: 7,
            border: '1px solid #a8141a',
            background: locked ? '#c66' : '#a8141a',
            color: '#fff',
            cursor: locked ? 'default' : 'pointer',
          }}
        >
          {busy === 'publish' ? 'Publishing…' : 'Publish story'}
        </button>
        <button type="button" onClick={saveDraft} disabled={locked} style={{ ...secondary, fontSize: 13, padding: '10px 18px' }}>
          {busy === 'draft' ? 'Saving…' : 'Save draft'}
        </button>
      </div>
    </div>
  );
}
