import { useEffect, useRef, type RefObject } from 'react';
import { renderMarkdown } from '../markdown/pipeline';
import { sanitizeRenderedMarkdown } from '../lib/sanitize-html';

interface MarkdownTextProps {
  text: string;
  className?: string;
  /**
   * Optional external ref. CommentCard measures this element to decide whether the
   * body overflows its line clamp, so it needs the same node this writes into.
   */
  innerRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Comment and reply bodies, rendered as markdown.
 *
 * These used to be raw JSX interpolation (`{comment.text}`), so a fenced block, a table or a
 * bold run reached the screen as literal characters. The document body has always gone through
 * markdown/pipeline.ts; comments simply never entered it. This is not new rendering support, it
 * is the same pipeline applied to a surface that was excluded from it.
 */
export function MarkdownText({ text, className, innerRef }: MarkdownTextProps) {
  const localRef = useRef<HTMLDivElement>(null);
  const ref = innerRef ?? localRef;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // allowFrontmatter: false — a comment is a FRAGMENT, and RenderOptions is explicit that a
    // fragment's offset 0 is not the document's. Without this a comment that opens with `---`
    // would have its first lines swallowed as frontmatter.
    const html = renderMarkdown(text ?? '', undefined, { allowFrontmatter: false });
    // Both sanitizers, exactly as MarkdownViewer does it: rehype-sanitize inside the pipeline,
    // then DOMPurify over the output. innerHTML through a ref rather than
    // dangerouslySetInnerHTML, so React never diffs against nodes we wrote ourselves.
    el.innerHTML = sanitizeRenderedMarkdown(html);
  }, [text, ref]);

  return <div ref={ref} className={className} />;
}
