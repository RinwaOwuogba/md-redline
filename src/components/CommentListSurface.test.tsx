// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const fetchPreferences = vi.fn();
const savePreferencesToDisk = vi.fn();
vi.mock('../lib/preferences-client', () => ({
  fetchPreferences: (...args: unknown[]) => fetchPreferences(...args),
  savePreferencesToDisk: (...args: unknown[]) => savePreferencesToDisk(...args),
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'system', setTheme: vi.fn() }),
}));

import { SettingsProvider } from '../contexts/SettingsContext';
import { CommentListSurface } from './CommentListSurface';
import type { MdComment } from '../types';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const OPEN_COMMENT: MdComment = {
  id: 'still-open',
  anchor: 'first anchor',
  text: 'This one still needs a decision',
  author: 'Dennis',
  timestamp: '2026-08-07T12:00:00.000Z',
};

const RESOLVED_COMMENT: MdComment = {
  id: 'settled',
  anchor: 'second anchor',
  text: 'This one was already settled',
  author: 'Dennis',
  timestamp: '2026-08-07T12:00:00.000Z',
  status: 'resolved',
};

function renderSurface(props: Partial<React.ComponentProps<typeof CommentListSurface>> = {}) {
  const defaults: React.ComponentProps<typeof CommentListSurface> = {
    comments: [OPEN_COMMENT, RESOLVED_COMMENT],
    activeCommentId: null,
    missingAnchors: new Set<string>(),
    onActivate: vi.fn(),
    onDelete: vi.fn(),
    onEdit: vi.fn(),
    onReply: vi.fn(),
    onEditReply: vi.fn(),
    onDeleteReply: vi.fn(),
    onBulkDelete: vi.fn(),
  };
  return render(
    <SettingsProvider>
      <CommentListSurface {...defaults} {...props} />
    </SettingsProvider>,
  );
}

/** Put the list on the Resolved filter, which hides the open comment. */
async function selectResolvedFilter() {
  const tab = await screen.findByRole('button', { name: /^Resolved/ });
  fireEvent.click(tab);
  await waitFor(() => expect(screen.queryByText(OPEN_COMMENT.text)).toBeNull());
}

beforeEach(() => {
  fetchPreferences.mockReset();
  fetchPreferences.mockResolvedValue({ settings: { enableResolve: true } });
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('focus request for a comment that no longer exists', () => {
  // A file-watcher reload or an agent rewrite can delete the requested
  // comment between the request and this effect (`comments` is a dep, so the
  // effect re-runs on the new list). Defaulting the missing comment's status
  // to 'open' widened the filter for a card that was never going to appear,
  // pulling the reviewer off Resolved and then stranding the request: the
  // re-run finds no node and returns without calling onFocusHandled.
  it('leaves the filter alone instead of widening toward a guess', async () => {
    const onFocusHandled = vi.fn();
    const { rerender } = renderSurface({ onFocusHandled });
    await selectResolvedFilter();

    rerender(
      <SettingsProvider>
        <CommentListSurface
          comments={[RESOLVED_COMMENT]}
          activeCommentId={null}
          missingAnchors={new Set<string>()}
          onActivate={vi.fn()}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onReply={vi.fn()}
          onEditReply={vi.fn()}
          onDeleteReply={vi.fn()}
          onBulkDelete={vi.fn()}
          onFocusHandled={onFocusHandled}
          requestedFocus={{ commentId: 'deleted-out-from-under-us', token: 1 }}
        />
      </SettingsProvider>,
    );

    // Still on Resolved: the settled card shows, and nothing widened.
    await waitFor(() => expect(screen.getByText(RESOLVED_COMMENT.text)).toBeTruthy());
    expect(screen.queryByText(OPEN_COMMENT.text)).toBeNull();
  });

  // The guard above must not cost the real case its widen.
  it('still widens toward a comment that does exist', async () => {
    const { rerender } = renderSurface();
    await selectResolvedFilter();

    rerender(
      <SettingsProvider>
        <CommentListSurface
          comments={[OPEN_COMMENT, RESOLVED_COMMENT]}
          activeCommentId={null}
          missingAnchors={new Set<string>()}
          onActivate={vi.fn()}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onReply={vi.fn()}
          onEditReply={vi.fn()}
          onDeleteReply={vi.fn()}
          onBulkDelete={vi.fn()}
          requestedFocus={{ commentId: OPEN_COMMENT.id, token: 1 }}
        />
      </SettingsProvider>,
    );

    await waitFor(() => expect(screen.getByText(OPEN_COMMENT.text)).toBeTruthy());
  });
});

describe('focus request against an active search', () => {
  // Every highlight click and density tick routes a focus request through
  // this effect now, so an unconditional setSearch('') threw away a
  // reviewer's search on a click that was already showing them the card.
  it('keeps a search that is not hiding the requested card', async () => {
    const { rerender } = renderSurface();
    const box = await screen.findByPlaceholderText('Search');
    fireEvent.change(box, { target: { value: 'still needs' } });
    await waitFor(() => expect(screen.queryByText(RESOLVED_COMMENT.text)).toBeNull());

    rerender(
      <SettingsProvider>
        <CommentListSurface
          comments={[OPEN_COMMENT, RESOLVED_COMMENT]}
          activeCommentId={null}
          missingAnchors={new Set<string>()}
          onActivate={vi.fn()}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onReply={vi.fn()}
          onEditReply={vi.fn()}
          onDeleteReply={vi.fn()}
          onBulkDelete={vi.fn()}
          requestedFocus={{ commentId: OPEN_COMMENT.id, token: 1 }}
        />
      </SettingsProvider>,
    );

    await waitFor(() =>
      expect((screen.getByPlaceholderText('Search') as HTMLInputElement).value).toBe('still needs'),
    );
  });

  it('clears a search that is hiding the requested card', async () => {
    const { rerender } = renderSurface();
    const box = await screen.findByPlaceholderText('Search');
    fireEvent.change(box, { target: { value: 'still needs' } });
    await waitFor(() => expect(screen.queryByText(RESOLVED_COMMENT.text)).toBeNull());

    rerender(
      <SettingsProvider>
        <CommentListSurface
          comments={[OPEN_COMMENT, RESOLVED_COMMENT]}
          activeCommentId={null}
          missingAnchors={new Set<string>()}
          onActivate={vi.fn()}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onReply={vi.fn()}
          onEditReply={vi.fn()}
          onDeleteReply={vi.fn()}
          onBulkDelete={vi.fn()}
          requestedFocus={{ commentId: RESOLVED_COMMENT.id, token: 1 }}
        />
      </SettingsProvider>,
    );

    await waitFor(() =>
      expect((screen.getByPlaceholderText('Search') as HTMLInputElement).value).toBe(''),
    );
  });
});

describe('commenting on the whole document', () => {
  it('renders the empty state without crashing', async () => {
    // The regression this guards: the document-comment composer's useState calls were added BELOW
    // this component's early return for the empty state. Hooks skipped on that path changed the
    // hook order, React threw, and the entire view failed to render — with two plans open, neither
    // appeared. Any conditional hook reintroduces exactly this.
    const { container } = renderSurface({ comments: [] });
    await waitFor(() => expect(container.firstChild).not.toBeNull());
  });

  it('offers the control only when a handler is supplied', () => {
    renderSurface({});
    expect(screen.queryByLabelText('Comment on the whole document')).toBeNull();
    cleanup();
    renderSurface({ onAddDocumentComment: vi.fn() });
    expect(screen.getByLabelText('Comment on the whole document')).not.toBeNull();
  });

  it('saves a document note with no anchor, then closes the composer', async () => {
    const onAddDocumentComment = vi.fn();
    renderSurface({ onAddDocumentComment });
    fireEvent.click(screen.getByLabelText('Comment on the whole document'));
    const box = await waitFor(() => screen.getByPlaceholderText('A note about this document as a whole…'));
    fireEvent.change(box, { target: { value: '  a note about the plan  ' } });
    fireEvent.click(screen.getByText('Comment'));
    expect(onAddDocumentComment).toHaveBeenCalledWith('a note about the plan');
    expect(screen.queryByTestId('doc-comment-composer')).toBeNull();
  });

  it('will not save an empty note', async () => {
    const onAddDocumentComment = vi.fn();
    renderSurface({ onAddDocumentComment });
    fireEvent.click(screen.getByLabelText('Comment on the whole document'));
    await waitFor(() => screen.getByTestId('doc-comment-composer'));
    fireEvent.click(screen.getByText('Comment'));
    expect(onAddDocumentComment).not.toHaveBeenCalled();
  });

  it('Escape abandons the note', async () => {
    const onAddDocumentComment = vi.fn();
    renderSurface({ onAddDocumentComment });
    fireEvent.click(screen.getByLabelText('Comment on the whole document'));
    const box = await waitFor(() => screen.getByPlaceholderText('A note about this document as a whole…'));
    fireEvent.change(box, { target: { value: 'never mind' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.queryByTestId('doc-comment-composer')).toBeNull();
    expect(onAddDocumentComment).not.toHaveBeenCalled();
  });
});

describe('leaving the FIRST comment', () => {
  it('offers the document-comment control when there are no comments yet', async () => {
    // The control lived only in the populated header, which the empty state returns before
    // reaching. So with nothing on the document there was no way to leave the first note — and a
    // note about the document as a whole has no text to select as an alternative.
    const onAddDocumentComment = vi.fn();
    renderSurface({ comments: [], onAddDocumentComment });
    expect(await waitFor(() => screen.getByLabelText('Comment on the whole document'))).not.toBeNull();
  });

  it('saves the first document note from the empty state', async () => {
    const onAddDocumentComment = vi.fn();
    renderSurface({ comments: [], onAddDocumentComment });
    fireEvent.click(await waitFor(() => screen.getByLabelText('Comment on the whole document')));
    const box = await waitFor(() => screen.getByPlaceholderText('A note about this document as a whole…'));
    fireEvent.change(box, { target: { value: 'the first note' } });
    fireEvent.click(screen.getByText('Comment'));
    expect(onAddDocumentComment).toHaveBeenCalledWith('the first note');
  });

  it('the empty state no longer claims selecting text is the only way in', () => {
    renderSurface({ comments: [], onAddDocumentComment: vi.fn() });
    expect(document.body.textContent).not.toContain('add your first comment');
  });

  it('still shows no control when the surface cannot create one', () => {
    renderSurface({ comments: [] });
    expect(screen.queryByLabelText('Comment on the whole document')).toBeNull();
  });
});
