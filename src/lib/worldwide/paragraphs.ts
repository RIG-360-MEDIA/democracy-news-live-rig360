/**
 * Split a markdown body into render blocks. The generator writes headings with a SINGLE trailing
 * newline (`## Heading\nText…`), so a plain `\n{2,}` split glues the heading onto the next paragraph
 * and it never renders as an <h2>. Force every heading line into its own block first.
 * DB-free: the Studio preview uses it in the browser.
 */
export function toParagraphs(body: string): string[] {
  return body
    .replace(/(^|\n)(#{1,6}\s+[^\n]+)/g, '\n\n$2\n\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}
