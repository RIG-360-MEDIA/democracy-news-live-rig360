// Editorial CMS — surface editor-authored manual stories in the reader feed & read path (epic 002).
// Manual stories live in rigwire.manual_stories (no generator row); they are adapted to the reader's
// StoryCard / StoryDetail shapes so a Create-page story appears and opens like any other.
// Only status PUBLISHABLE* rows surface — Unpublished / Deleted manual stories (F9) never reach readers,
// and a story whose headline is a HIGH-confidence internal prompt never renders (isPromptLeak, F9).
// Body paragraphs are never filtered; lower-confidence matches are only flagged in the Studio.

import { sql } from '@/lib/db';

import { toManualDetail, type ManualStoryFields } from './manual-view';
import { isPromptLeak, withoutPromptLeak } from './prompt-leak';

import type { StoryDetail } from '@/lib/worldwide/detail';
import type { StoryCard } from '@/lib/worldwide/types';

interface CardRow {
  id: string;
  headline: string;
  dek: string | null;
  topic: string | null;
  country: string | null;
  image_url: string | null;
  importance: string | number;
  created_at: string | Date;
}

/** Publishable manual stories as reader front-page cards (merged into the ranking pool). */
export async function manualStoryCards(): Promise<StoryCard[]> {
  const rows = (await sql`
    SELECT id::text AS id, headline, dek, topic, country, image_url, importance, created_at
    FROM rigwire.manual_stories
    WHERE status LIKE 'PUBLISHABLE%'
    ORDER BY created_at DESC
    LIMIT 50
  `) as unknown as CardRow[];
  const now = Date.now();
  return rows.filter((r) => !isPromptLeak(r.headline)).map((r): StoryCard => ({
    id: r.id,
    title: r.headline,
    deck: withoutPromptLeak(r.dek),
    image: r.image_url,
    hasArticle: true,
    topic: (r.topic || 'OTHER').toUpperCase(),
    country: r.country || 'XX',
    importance: Number(r.importance),
    independentSources: 1,
    articleCount: 1,
    facts: 0,
    lastSeenAt: new Date(r.created_at).toISOString(),
    freshnessSeconds: Math.max(0, (now - new Date(r.created_at).getTime()) / 1000),
    isScoop: false,
    dominantEntity: null,
  }));
}

/** Resolve a manual story into the reader's StoryDetail (fallback when no generated row exists). */
export async function manualStoryDetail(id: string): Promise<StoryDetail | null> {
  const rows = (await sql`
    SELECT headline, dek, body, topic, country, image_url, image_url_2, image_url_3, pull_quote, created_at
    FROM rigwire.manual_stories
    WHERE id = ${id} AND status LIKE 'PUBLISHABLE%'
    LIMIT 1
  `) as unknown as ManualStoryFields[];
  if (rows.length === 0) return null;
  const r = rows[0];
  if (isPromptLeak(r.headline)) return null; // a brief, not a story — never render it
  return toManualDetail(id, r);
}
