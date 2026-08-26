// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { MarkdownText } from './MarkdownText';

afterEach(cleanup);

describe('MarkdownText', () => {
  it('renders bold as an element instead of literal asterisks', () => {
    const { container } = render(<MarkdownText text="see **pipeline.ts** for why" />);
    expect(container.querySelector('strong')?.textContent).toBe('pipeline.ts');
    expect(container.textContent).not.toContain('**');
  });

  it('renders a fenced block as pre/code, not as literal backticks', () => {
    // The defect this component exists for: a mermaid or code fence in a comment reached the
    // screen as ``` characters inside one <p>.
    const { container } = render(<MarkdownText text={'before\n\n```js\nconst a = 1;\n```\n'} />);
    expect(container.querySelector('pre code')).not.toBeNull();
    expect(container.textContent).not.toContain('```');
  });

  it('renders a GFM table', () => {
    const { container } = render(<MarkdownText text={'| a | b |\n| - | - |\n| 1 | 2 |'} />);
    expect(container.querySelectorAll('table').length).toBe(1);
    expect(container.querySelectorAll('td').length).toBe(2);
  });

  it('does not eat a leading --- as frontmatter', () => {
    // A comment is a fragment, so allowFrontmatter must be false. Otherwise a comment that opens
    // with a rule loses its first lines silently.
    const { container } = render(<MarkdownText text={'---\nkept: yes\n---\nvisible'} />);
    expect(container.textContent).toContain('visible');
    expect(container.textContent).toContain('kept: yes');
  });

  it('strips script tags', () => {
    const { container } = render(<MarkdownText text={'hi <script>alert(1)</script> there'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).not.toContain('alert(1)');
  });

  it('applies the className to the element it renders into', () => {
    const { container } = render(<MarkdownText text="x" className="text-sm foo" />);
    expect((container.firstElementChild as HTMLElement).className).toBe('text-sm foo');
  });

  it('re-renders when the text changes', () => {
    const { container, rerender } = render(<MarkdownText text="**one**" />);
    expect(container.querySelector('strong')?.textContent).toBe('one');
    rerender(<MarkdownText text="**two**" />);
    expect(container.querySelector('strong')?.textContent).toBe('two');
  });

});

describe('MarkdownText fenced-block collapsing', () => {
  const FENCE = 'intro\n\n```mermaid\nflowchart LR\n  A --> B\n```\n';

  it('collapses a fenced block to a marker in a rail card', () => {
    // A diagram in a 300px card is unreadable, and a long fence pushes the comment itself off
    // the bottom of the card.
    const { container } = render(<MarkdownText text={FENCE} />);
    const toggle = container.querySelector('.mdr-block-toggle') as HTMLButtonElement;
    expect(toggle).not.toBeNull();
    expect(toggle.textContent).toContain('diagram');
    expect((container.querySelector('pre') as HTMLElement).hidden).toBe(true);
  });

  it('names the language when it is not mermaid, and counts the lines', () => {
    const { container } = render(<MarkdownText text={'```js\nconst a = 1;\nconst b = 2;\n```'} />);
    const toggle = container.querySelector('.mdr-block-toggle')!;
    expect(toggle.textContent).toContain('js block');
    expect(toggle.textContent).toContain('2 lines');
  });

  it('reveals the block when the marker is clicked, and hides it again', () => {
    const { container } = render(<MarkdownText text={FENCE} />);
    const toggle = container.querySelector('.mdr-block-toggle') as HTMLButtonElement;
    const pre = container.querySelector('pre') as HTMLElement;
    fireEvent.click(toggle);
    expect(pre.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(toggle);
    expect(pre.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not let revealing a block also activate the card', () => {
    // The card is clickable — it selects the thread and scrolls the document. Revealing a block
    // must not do that too.
    const onParentClick = vi.fn();
    const { container } = render(
      <div onClick={onParentClick}>
        <MarkdownText text={FENCE} />
      </div>,
    );
    fireEvent.click(container.querySelector('.mdr-block-toggle') as HTMLButtonElement);
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it('renders fenced blocks in full when expanded', () => {
    // The ruling: in the expanded view, rich content auto-expands. No second click.
    const { container } = render(<MarkdownText text={FENCE} expanded />);
    expect(container.querySelector('.mdr-block-toggle')).toBeNull();
    expect((container.querySelector('pre') as HTMLElement).hidden).toBe(false);
  });

  it('keeps the block text in the element even while collapsed', () => {
    // The <pre> is hidden, never removed: CommentCard measures this element for clamping, and
    // removing the node would drop the text out of anything reading the card's content.
    const { container } = render(<MarkdownText text={FENCE} />);
    expect(container.textContent).toContain('flowchart LR');
  });

  it('leaves prose alone', () => {
    const { container } = render(<MarkdownText text="just **prose** here" />);
    expect(container.querySelector('.mdr-block-toggle')).toBeNull();
  });
});