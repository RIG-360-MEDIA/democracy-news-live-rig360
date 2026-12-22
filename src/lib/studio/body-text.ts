// The story body as editors type it: blank line = new paragraph, "## " = heading, **text** = bold.
// Pasting turns the formatting of the source (Word, Google Docs, a web page) into those visible marks, so an
// editor always sees what will be a heading or bold. Client-safe, no DOM globals (unit-testable).

/** The bits of a DOM node the converter reads. */
export interface NodeLike {
  nodeType: number;
  nodeName: string;
  textContent: string | null;
  childNodes: ArrayLike<NodeLike>;
  style?: { fontWeight?: string };
}

type Run = { text: string; bold: boolean };
type Block = { heading: boolean; runs: Run[] };

const BLOCK_TAG = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|SECTION|ARTICLE|HEADER|FOOTER|MAIN|FIGURE|FIGCAPTION|TABLE|TR|TD|TH|PRE|HR|BR)$/;
const SKIP_TAG = /^(STYLE|SCRIPT|HEAD|TITLE|META|LINK|NOSCRIPT|TEMPLATE)$/;

/** A short standalone line that reads like a section heading ("The project"). A guess: the editor sees the "## " it adds. */
export function looksLikeHeading(line: string): boolean {
  const t = line.trim();
  return t.length <= 70 && t.split(/\s+/).length <= 9 && /^[A-Z]/.test(t) && !/[.?!:;,]["'”’)]?$/.test(t) && !/\*\*/.test(t);
}

/** Put "## " in front of the paragraphs that look like headings. */
export function markHeadings(body: string): string {
  return body.replace(/[^\n]+(?:\n[^\n]+)*/g, (p) => (!p.includes('\n') && looksLikeHeading(p) ? `## ${p.trim()}` : p));
}

export const hasHeading = (body: string): boolean => /^#{1,6}\s/m.test(body);

/** Pasted text without formatting. Lines become paragraphs when the source used single line breaks for them. */
export function plainToBody(text: string): string {
  const t = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[ \t]+$/gm, '');
  const lines = t.split('\n').filter((l) => l.trim());
  if (lines.length < 2) return text;
  // Hard-wrapped text (a PDF) breaks mid-sentence: leave it. Otherwise each line is a paragraph.
  const whole = lines.filter((l) => /[.?!:"'”’)]$/.test(l.trim()) || looksLikeHeading(l)).length;
  const body = /\n\s*\n/.test(t) || whole < lines.length * 0.6 ? t.replace(/\n(?:[ \t]*\n)+/g, '\n\n').trim() : lines.map((l) => l.trim()).join('\n\n');
  return hasHeading(body) ? body : markHeadings(body);
}

function isBold(n: NodeLike, inherited: boolean): boolean {
  const w = n.style?.fontWeight;
  if (w) return w === 'bold' || w === 'bolder' || Number(w) >= 600;   // Google Docs wraps everything in <b style="font-weight:normal">
  return inherited || n.nodeName === 'B' || n.nodeName === 'STRONG';
}

function toText(runs: ReadonlyArray<Run>): string {
  const merged: Run[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && (last.bold === r.bold || !r.text.trim())) last.text += r.text;
    else merged.push({ ...r });
  }
  return merged
    .map(({ text, bold }) => (bold && text.trim() ? text.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1**$2**$3') : text))
    .join('').replace(/\s+/g, ' ').trim();
}

/** Pasted rich text (a parsed HTML document's body) as body text with visible marks. */
export function htmlToBody(root: NodeLike): string {
  const blocks: Block[] = [];
  let cur: Block = { heading: false, runs: [] };
  const flush = (heading: boolean): void => {
    if (cur.runs.some((r) => r.text.trim())) blocks.push(cur);
    cur = { heading, runs: [] };
  };
  const walk = (n: NodeLike, bold: boolean, heading: boolean): void => {
    if (n.nodeType === 3) {
      cur.runs.push({ text: (n.textContent ?? '').replace(/[\s\u00a0]+/g, ' ').replace(/\*/g, ''), bold });
      return;
    }
    if (n.nodeType !== 1 || SKIP_TAG.test(n.nodeName)) return;
    const block = BLOCK_TAG.test(n.nodeName);
    const inHeading = heading || /^H[1-6]$/.test(n.nodeName);
    if (block) flush(inHeading);
    if (n.nodeName === 'LI') cur.runs.push({ text: '• ', bold: false });
    const b = isBold(n, bold);
    for (const c of Array.from(n.childNodes)) walk(c, b, inHeading);
    if (block) flush(heading);
  };
  walk(root, false, false);
  flush(false);

  if (blocks.length === 1 && !blocks[0].heading) return toText(blocks[0].runs);   // a phrase pasted mid-sentence
  const out = blocks.map(({ heading, runs }) => {
    const plain = runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
    const boldLine = runs.every((r) => r.bold || !r.text.trim()) && looksLikeHeading(plain);   // Word headings are often just bold
    return heading || boldLine ? `## ${plain}` : toText(runs);
  }).join('\n\n');
  return hasHeading(out) ? out : markHeadings(out);
}
