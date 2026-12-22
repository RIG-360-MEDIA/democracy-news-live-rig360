// A manual story's fields as the reader's StoryDetail. Used by the live page (manual-feed.ts) AND the Studio's live
// preview, so the preview cannot drift from the site. Client-safe (no database imports).
import { toParagraphs } from '@/lib/worldwide/paragraphs';

import { withoutPromptLeak } from './prompt-leak';

import type { StoryDetail } from '@/lib/worldwide/detail';

export interface ManualStoryFields {
  headline: string;
  dek: string | null;
  body: string;
  topic: string | null;
  country: string | null;
  image_url: string | null;
  image_url_2: string | null;
  image_url_3: string | null;
  pull_quote: string | null;
  created_at: string | Date;
}

export function toManualDetail(id: string, r: ManualStoryFields): StoryDetail {
  const topicLabel = r.topic && r.topic !== 'OTHER' ? r.topic.charAt(0) + r.topic.slice(1).toLowerCase() : 'News';
  const country = r.country && r.country !== 'XX' ? r.country : '';
  const kicker = [topicLabel, country].filter(Boolean).join(' · ');
  const paragraphs = toParagraphs(r.body);
  const words = r.body.split(/\s+/).length;

  return {
    id,
    kicker,
    title: r.headline,
    deck: withoutPromptLeak(r.dek),
    image: r.image_url,
    heroImage: null, // editor-authored manual stories use their own uploaded image
    images: [r.image_url_2, r.image_url_3].map((url) => (url ? { url, source: null } : null)), // slot order kept: image 3 alone stays third
    pullQuote: r.pull_quote,
    stats: null,
    coverage: [],
    paragraphs: paragraphs.length > 0 ? paragraphs : [r.body.trim()],
    markedHeadingsOnly: true, // the editor sees every "## ", so nothing else becomes a heading
    tweets: [], // editor-authored manual stories carry no auto-selected tweets
    readTime: `${Math.max(2, Math.round(words / 200))} min read`,
    date: new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  };
}
