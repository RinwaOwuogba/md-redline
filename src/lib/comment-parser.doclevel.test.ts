import { describe, it, expect } from 'vitest';
import { insertComment, parseComments, detectMissingAnchors } from './comment-parser';

const DOC = '---\ntitle: A plan\n---\n\n## Goals\n\nShip the thing.\n';

describe('document-level comments (empty anchor)', () => {
  it('places the marker at the very top, ahead of frontmatter', () => {
    // Anything else would sit inside the document's own structure and shift other markers.
    const out = insertComment(DOC, '', 'a note about the whole plan');
    expect(out.startsWith('<!-- @comment')).toBe(true);
    expect(out).toContain('---\ntitle: A plan\n---');
  });

  it('actually changes the document, so the UI does not read it as a failed insert', () => {
    // insertComment returns the input unchanged when it cannot place a marker, and useComments
    // treats that as "the comment was lost".
    const out = insertComment(DOC, '', 'note');
    expect(out).not.toBe(DOC);
  });

  it('round-trips through the parser with an empty anchor', () => {
    const out = insertComment(DOC, '', 'about the whole plan');
    const { comments } = parseComments(out);
    expect(comments.length).toBe(1);
    expect(comments[0].anchor).toBe('');
    expect(comments[0].text).toBe('about the whole plan');
  });

  it('is never reported as an orphaned anchor', () => {
    // There is no phrase that could stop resolving. Searching for '' would "find" it at offset 0
    // by accident, so the skip is explicit.
    const out = insertComment(DOC, '', 'note');
    const { comments, cleanMarkdown } = parseComments(out);
    expect(detectMissingAnchors(cleanMarkdown, comments).size).toBe(0);
  });

  it('stays un-orphaned after the document is rewritten underneath it', () => {
    const out = insertComment(DOC, '', 'note');
    const { comments } = parseComments(out);
    const rewritten = '## Something else entirely\n\nNothing of the original survives.\n';
    expect(detectMissingAnchors(rewritten, comments).size).toBe(0);
  });

  it('leaves the document body untouched', () => {
    const out = insertComment(DOC, '', 'note');
    const { cleanMarkdown } = parseComments(out);
    expect(cleanMarkdown).toContain('Ship the thing.');
    expect(cleanMarkdown).toContain('## Goals');
  });

  it('coexists with ordinary anchored comments', () => {
    const withAnchor = insertComment(DOC, 'Ship the thing.', 'anchored note');
    const withBoth = insertComment(withAnchor, '', 'document note');
    const { comments, cleanMarkdown } = parseComments(withBoth);
    expect(comments.length).toBe(2);
    expect(comments.filter((c) => c.anchor === '').length).toBe(1);
    expect(detectMissingAnchors(cleanMarkdown, comments).size).toBe(0);
  });
});
