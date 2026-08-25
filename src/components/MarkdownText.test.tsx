// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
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
