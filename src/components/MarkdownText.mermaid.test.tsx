// @vitest-environment jsdom
// A separate file from MarkdownText.test.tsx on purpose: vi.mock is hoisted per module, and a
// stubbed svgMap would replace the fenced source in the collapsing tests over there — one of
// which asserts the source text survives.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

const SOURCE = 'flowchart LR\n  A["phone"] --> B["DERP"]';
const SVG = '<svg aria-label="drawn"><text>phone</text><text>DERP</text></svg>';

vi.mock('../hooks/useMermaidRenderer', () => ({
  useMermaidRenderer: () => new Map([[SOURCE, { svg: SVG }]]),
}));
vi.mock('../hooks/useThemePersistence', () => ({
  usePersistedTheme: () => 'light',
  useSetPersistedTheme: () => vi.fn(),
}));

import { MarkdownText } from './MarkdownText';

afterEach(cleanup);

const withDiagram = 'before\n\n```mermaid\n' + SOURCE + '\n```\n';

describe('MarkdownText mermaid rendering', () => {
  it('draws the diagram instead of showing its source', () => {
    const { container } = render(<MarkdownText text={withDiagram} expanded />);
    expect(container.querySelector('.mermaid-svg svg')).not.toBeNull();
    expect(container.textContent).not.toContain('flowchart LR');
    expect(container.textContent).toContain('phone');
  });

  it('keeps the <pre> element so the collapse marker still has something to toggle', () => {
    // The drawn SVG replaces the CONTENTS of the pre, not the pre itself. Swapping the node out
    // would orphan the marker button that holds a reference to it.
    const { container } = render(<MarkdownText text={withDiagram} />);
    const pre = container.querySelector('pre') as HTMLElement;
    expect(pre).not.toBeNull();
    expect(pre.className).toContain('mdr-mermaid-rendered');
    expect(pre.querySelector('.mermaid-svg svg')).not.toBeNull();
  });

  it('a drawn diagram is still collapsed in a rail card, and reveals on click', () => {
    const { container } = render(<MarkdownText text={withDiagram} />);
    const pre = container.querySelector('pre') as HTMLElement;
    const toggle = container.querySelector('.mdr-block-toggle') as HTMLButtonElement;
    expect(toggle.textContent).toContain('diagram');
    expect(pre.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(pre.hidden).toBe(false);
    expect(pre.querySelector('svg')).not.toBeNull();
  });

  it('records the source on the element so the async pass can find it after the swap', () => {
    // Once the SVG is in, there is no code.language-mermaid left to read the source back from.
    const { container } = render(<MarkdownText text={withDiagram} expanded />);
    expect((container.querySelector('pre') as HTMLElement).dataset.mermaidSource).toBe(SOURCE);
  });

  it('leaves a non-mermaid fence alone', () => {
    const { container } = render(<MarkdownText text={'```js\nconst a = 1;\n```'} expanded />);
    expect(container.querySelector('.mermaid-svg')).toBeNull();
    expect(container.textContent).toContain('const a = 1;');
  });
});
