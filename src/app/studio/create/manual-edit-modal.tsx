'use client';

// Full-screen editor for a manual story from "Recently created" (like Watch & decide on the Videos page): the fields
// on the left, a live preview of the finished story on the right (story-editor.tsx). Save sends only
// what changed to PATCH /api/studio/manual/[id] (audited; a live story updates on the site at once). Esc / Cancel
// close it - after a confirm when there are unsaved changes.

import { useEffect, useState } from 'react';

import { hasHeading, markHeadings } from '@/lib/studio/body-text';

import StoryEditor, { type StoryFields } from './story-editor';

const RED = '#a8141a';

export default function ManualEditModal({ id, initial, live, draft = false, onClose, onSaved }: {
  id: string;
  initial: StoryFields;
  live: boolean;
  /** A saved draft: Save draft keeps it off the site, Publish puts it live (and it leaves Drafts). */
  draft?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  // A draft saved before "## " was shown: mark the lines that used to become headings by themselves.
  // ponytail: a draft with short lines but deliberately no heading at all gets marks again on each open.
  const [opened] = useState<StoryFields>(() =>
    (draft && !hasHeading(initial.body) ? { ...initial, body: markHeadings(initial.body) } : initial));
  const [f, setF] = useState<StoryFields>(opened);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<null | 'save' | 'publish'>(null);
  const [err, setErr] = useState<string | null>(null);
  const dirty = (Object.keys(initial) as Array<keyof StoryFields>).some((k) => f[k] !== opened[k]);

  function close() {
    if (dirty && !window.confirm('Close without saving your changes?')) return;
    onClose();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';                     // the page behind does not scroll
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  });

  const set = (k: keyof StoryFields, v: string) => setF((x) => ({ ...x, [k]: v }));

  async function save(publish = false) {
    setErr(null);
    if (!f.headline.trim() || (!f.body.trim() && (publish || !draft))) {
      setErr(publish || !draft ? 'Headline and body are required.' : 'A draft needs a headline.');
      return;
    }
    const changed: Record<string, unknown> = {};
    for (const k of Object.keys(initial) as Array<keyof StoryFields>) {
      if (f[k] !== initial[k] && !(k === 'body' && !f.body.trim())) changed[k] = k === 'importance' ? Number(f[k]) : f[k];
    }
    if (publish) changed.status = 'PUBLISHABLE';                  // a draft goes live now and leaves Drafts
    if (Object.keys(changed).length === 0) {
      onClose();
      return;
    }
    setBusy(publish ? 'publish' : 'save');
    try {
      const r = await fetch(`/api/studio/manual/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changed),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) throw new Error(j?.error?.message ?? String(r.status));
      onSaved();
    } catch (e) {
      setErr('Save failed: ' + (e instanceof Error ? e.message : 'error'));
    } finally {
      setBusy(null);
    }
  }

  const pill = (bg: string, fg = '#fff'): React.CSSProperties => ({ padding: '11px 22px', borderRadius: 999, border: 0, background: bg, color: fg, fontSize: 13.5, fontWeight: 800, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.6 : 1 });

  return (
    <div role="dialog" aria-modal="true" aria-label="Edit story" onClick={close}
      style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(10,12,18,0.82)', backdropFilter: 'blur(6px)', display: 'flex', flexDirection: 'column' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ margin: '28px auto 0', width: 'min(1760px, 96vw)', flex: 1, minHeight: 0, background: '#faf8f4', borderRadius: 14, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6)' }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 22px', borderBottom: '1px solid #eee' }}>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', color: live ? '#2e7d32' : '#8a6d1a' }}>
            {draft ? 'DRAFT - NOT ON THE SITE' : live ? 'LIVE ON THE SITE - saving updates it at once' : 'NOT ON THE SITE'}
          </span>
          <span style={{ flex: 1 }} />
          {dirty && <span style={{ fontSize: 12, color: '#8a6d1a' }}>Unsaved changes</span>}
          <button type="button" aria-label="Close" onClick={close} style={{ border: 0, background: 'transparent', fontSize: 22, cursor: 'pointer', color: '#555' }}>×</button>
        </header>

        <div style={{ flex: 1, minHeight: 0, padding: 22, overflow: 'auto' }}>
          <StoryEditor fields={f} set={set} onUploading={setUploading} previewHeight="calc(100vh - 230px)" />
        </div>

        <footer style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 22px', borderTop: '1px solid #eee' }}>
          {err && <span role="alert" style={{ color: RED, fontSize: 12.5 }}>{err}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" onClick={close} style={pill('#ece9e2', '#333')}>Cancel</button>
          {draft ? (
            <>
              <button type="button" disabled={busy !== null || uploading} onClick={() => void save()} style={{ ...pill('#fff', '#1b4b91'), border: '1px solid #c9dcf5' }}>
                {busy === 'save' ? 'Saving…' : 'Save draft'}
              </button>
              <button type="button" disabled={busy !== null || uploading} onClick={() => void save(true)} style={pill(RED)}>
                {busy === 'publish' ? 'Publishing…' : 'Publish - put it live'}
              </button>
            </>
          ) : (
            <button type="button" disabled={busy !== null || uploading} onClick={() => void save()} style={pill(RED)}>
              {busy === 'save' ? 'Saving…' : live ? 'Save - update on the site' : 'Save changes'}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
