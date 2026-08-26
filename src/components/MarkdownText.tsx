import { useEffect, useRef, type RefObject } from 'react';
import { renderMarkdown } from '../markdown/pipeline';
import { sanitizeRenderedMarkdown } from '../lib/sanitize-html';
import { usePersistedTheme } from '../hooks/useThemePersistence';
import { useMermaidRenderer } from '../hooks/useMermaidRenderer';

interface MarkdownTextProps {
  text: string;
  className?: string;
  /**
   * Optional external ref. CommentCard measures this element to decide whether the
   * body overflows its line clamp, so it needs the same node this writes into.
   */
  innerRef?: RefObject<HTMLDivElement | null>;
  /**
   * Rendered inside an expanded thread. Fenced blocks render in full there; in a rail card they
   * collapse to a one-line marker, because a diagram in a 300px card is unreadable either way and
   * a long fence pushes the actual comment off the bottom.
   */
  expanded?: boolean;
}

/**
 * Comment and reply bodies, rendered as markdown.
 *
 * These used to be raw JSX interpolation (`{comment.text}`), so a fenced block, a table or a
 * bold run reached the screen as literal characters. The document body has always gone through
 * markdown/pipeline.ts; comments simply never entered it. This is not new rendering support, it
 * is the same pipeline applied to a surface that was excluded from it.
 */
/**
 * Replace each fenced block with a one-line marker that reveals it on click.
 *
 * The <pre> is HIDDEN, never removed. Removing it would drop the block's text out of the element
 * CommentCard measures for clamping, and out of anything that reads the card's textContent.
 */
function collapseFencedBlocks(root: HTMLElement) {
  for (const pre of [...root.querySelectorAll('pre')]) {
    const code = pre.querySelector('code');
    const lang = /language-([\w-]+)/.exec(code?.className ?? '')?.[1] ?? '';
    const label = lang === 'mermaid' ? 'diagram' : lang ? `${lang} block` : 'code block';
    const lines = (pre.textContent ?? '').trim().split('\n').length;
    const caption = `${label} · ${lines} line${lines === 1 ? '' : 's'}`;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mdr-block-toggle text-xs text-content-muted hover:text-content';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = `▸ ${caption}`;
    pre.hidden = true;

    toggle.addEventListener('click', (e) => {
      // The card itself is clickable (it activates the thread). Without this, revealing a block
      // also selects the comment and scrolls the document.
      e.stopPropagation();
      pre.hidden = !pre.hidden;
      toggle.setAttribute('aria-expanded', String(!pre.hidden));
      toggle.textContent = `${pre.hidden ? '▸' : '▾'} ${caption}`;
    });

    pre.parentNode?.insertBefore(toggle, pre);
  }
}

export function MarkdownText({ text, className, innerRef, expanded = false }: MarkdownTextProps) {
  const localRef = useRef<HTMLDivElement>(null);
  const ref = innerRef ?? localRef;
  const theme = usePersistedTheme();
  // The same hook the document viewer uses, so a diagram in a comment and the identical diagram in
  // the document are drawn by one implementation and share its cache.
  const svgMap = useMermaidRenderer(text ?? '', theme ?? 'system');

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
    // Record each diagram's source on the <pre> BEFORE anything replaces its contents. The async
    // pass below swaps the code block for an SVG, and after that there is no `code.language-mermaid`
    // left to read the source back from.
    for (const pre of el.querySelectorAll('pre')) {
      const code = pre.querySelector('code.language-mermaid');
      if (code) pre.dataset.mermaidSource = (code.textContent ?? '').trim();
    }
    if (!expanded) collapseFencedBlocks(el);
  }, [text, ref, expanded]);

  // Draw the diagrams once mermaid has rendered them. Separate effect because rendering is async:
  // the markup above must exist first, and svgMap arrives later.
  useEffect(() => {
    const el = ref.current;
    if (!el || svgMap.size === 0) return;
    for (const pre of el.querySelectorAll<HTMLElement>('pre[data-mermaid-source]')) {
      const source = pre.dataset.mermaidSource ?? '';
      const result = svgMap.get(source);
      if (!result?.svg) continue;
      if (pre.querySelector('.mermaid-svg')) continue; // already drawn
      const holder = document.createElement('div');
      holder.className = 'mermaid-svg';
      // Already DOMPurify-sanitized inside mermaid-renderer.ts, same as the document viewer.
      holder.innerHTML = result.svg;
      // Replace the CONTENTS, not the <pre> itself: the collapse marker holds a reference to this
      // element and toggles its `hidden`, so swapping the node out would orphan that control.
      pre.replaceChildren(holder);
      pre.classList.add('mdr-mermaid-rendered');
    }
  }, [svgMap, text, ref, expanded]);

  return <div ref={ref} className={className} />;
}
