// Create tab: pasted text shows its headings and bold as "## " / ** marks, and only marked lines become headings.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { StoryRead } from '@/components/long-read/story-read';
import { htmlToBody, markHeadings, plainToBody, type NodeLike } from '@/lib/studio/body-text';
import { cropTo16x9 } from '@/lib/studio/image-crop';
import { toManualDetail } from '@/lib/studio/manual-view';

const t = (s: string): NodeLike => ({ nodeType: 3, nodeName: '#text', textContent: s, childNodes: [] });
const el = (name: string, kids: Array<NodeLike | string>, fontWeight = ''): NodeLike => ({
  nodeType: 1, nodeName: name.toUpperCase(), textContent: null, style: { fontWeight },
  childNodes: kids.map((k) => (typeof k === 'string' ? t(k) : k)),
});

describe('htmlToBody', () => {
  it('marks headings and bold (Word / web page)', () => {
    const doc = el('body', [el('h2', ['The project']), '\n', el('p', ['It is ', el('strong', ['very ']), 'big.\nReally.'])]);
    expect(htmlToBody(doc)).toBe('## The project\n\nIt is **very** big. Really.');
  });
  it('Google Docs: the normal-weight <b> wrapper is not bold, weight-700 spans are; a short bold line is a heading', () => {
    const doc = el('body', [el('b', [
      el('p', [el('span', ['The case'], '700')]), el('p', [el('span', ['Plain '], '400'), el('span', ['bold'], '700'), el('span', ['.'], '400')]),
    ], 'normal')]);
    expect(htmlToBody(doc)).toBe('## The case\n\nPlain **bold**.');
  });
  it('guesses headings only when the source has none, and leaves a pasted phrase alone', () => {
    expect(htmlToBody(el('body', [el('p', ['The project']), el('p', ['A sentence.'])]))).toBe('## The project\n\nA sentence.');
    expect(htmlToBody(el('body', [el('h2', ['Real']), el('p', ['Omar Abdullah']), el('p', ['A sentence.'])]))).toBe('## Real\n\nOmar Abdullah\n\nA sentence.');
    expect(htmlToBody(el('body', [el('span', ['Omar Abdullah'])]))).toBe('Omar Abdullah');
  });
});

describe('plainToBody', () => {
  it('marks short lines and splits single line breaks into paragraphs', () => {
    expect(plainToBody('First sentence.\nThe project\nSecond sentence.')).toBe('First sentence.\n\n## The project\n\nSecond sentence.');
  });
  it('leaves hard-wrapped text and single phrases as they are', () => {
    const wrapped = 'the long line that carries on\nacross the page and then goes\non to end here.';
    expect(plainToBody(wrapped)).toBe(wrapped);
    expect(plainToBody('Omar Abdullah')).toBe('Omar Abdullah');
  });
  it('markHeadings does not mark twice', () => {
    expect(markHeadings('## The project\n\nText here.')).toBe('## The project\n\nText here.');
  });
});

it('a manual story renders only marked lines as headings', () => {
  const story = toManualDetail('x', { headline: 'H', dek: null, body: '## Marked\n\nNot marked\n\nA **bold** word.', topic: 'OTHER', country: null, image_url: null, created_at: new Date(0) });
  const html = renderToStaticMarkup(createElement(StoryRead, { story }));
  expect(html).toMatch(/<div style="[^"]*">Marked<\/div>/);
  expect(html).toMatch(/<p [^>]*><span>Not marked<\/span><\/p>/);
  expect(html).toMatch(/<strong[^>]*>bold<\/strong>/);
});

it('crops to a centred 16:9 and never enlarges', () => {
  expect(cropTo16x9(4000, 3000)).toEqual({ sx: 0, sy: 375, sw: 4000, sh: 2250, width: 1600, height: 900 });
  expect(cropTo16x9(900, 1600)).toMatchObject({ sx: 0, sw: 900, width: 900, height: 506 });
  expect(cropTo16x9(3200, 900)).toEqual({ sx: 800, sy: 0, sw: 1600, sh: 900, width: 1600, height: 900 });
});
