// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

// Mock preferences-client so SettingsContext doesn't hit the network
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
import { ThreadCard } from './ThreadCard';
import type { MdComment } from '../types';

function AllProviders({ children }: { children: ReactNode }) {
  return createElement(SettingsProvider, null, children);
}

// jsdom has no ResizeObserver; CommentCard (wrapped by ThreadCard) observes
// its text node to re-check clamping on resize.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  fetchPreferences.mockReset();
  fetchPreferences.mockResolvedValue({ settings: {} });
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const baseThreadProps = {
  thread: {
    id: 'cmt_1',
    anchor: 'Hello world',
    text: 'This needs revision.',
    author: 'Claude',
    timestamp: new Date().toISOString(),
    agentInitiated: true,
  } as MdComment,
  active: false,
  onSelect: vi.fn(),
  onReply: vi.fn(),
  onDelete: vi.fn(),
  onEdit: vi.fn(),
  onEditReply: vi.fn(),
  onDeleteReply: vi.fn(),
};

describe('ThreadCard wrapper', () => {
  it('thread wrapper suppresses the native outline and uses the ring on keyboard focus', () => {
    render(createElement(ThreadCard, baseThreadProps), { wrapper: AllProviders });
    const wrapper = document.querySelector('[data-comment-card-id]')!;
    expect(wrapper.className).toContain('outline-none');
    expect(wrapper.className).toContain('focus-visible:ring-2');
  });

});

describe('ThreadCard expansion', () => {
  const renderCard = () =>
    render(createElement(ThreadCard, baseThreadProps), { wrapper: AllProviders });

  it('offers an Expand control and starts collapsed', () => {
    renderCard();
    expect(screen.getByLabelText('Expand thread')).not.toBeNull();
    expect(screen.queryByTestId('thread-modal')).toBeNull();
  });

  it('opens the thread in a modal when expanded', () => {
    renderCard();
    fireEvent.click(screen.getByLabelText('Expand thread'));
    expect(screen.getByTestId('thread-modal')).not.toBeNull();
    expect(screen.getByText('This needs revision.')).not.toBeNull();
  });

  it('titles the modal with the anchor the thread is attached to', () => {
    renderCard();
    fireEvent.click(screen.getByLabelText('Expand thread'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toContain('Hello world');
  });

  it('moves the card into the modal rather than rendering it twice', () => {
    // Two live cards for one thread would duplicate data-comment-card-id, which the rail uses to
    // scroll a thread into view, and would let the editor be open in two places at once.
    renderCard();
    fireEvent.click(screen.getByLabelText('Expand thread'));
    expect(document.querySelectorAll('[data-comment-card-id]').length).toBe(1);
    expect(screen.getAllByText('This needs revision.').length).toBe(1);
  });

  it('withdraws the Expand control while already expanded', () => {
    renderCard();
    fireEvent.click(screen.getByLabelText('Expand thread'));
    expect(screen.queryByLabelText('Expand thread')).toBeNull();
  });

  it('returns the card to the rail when the modal closes', () => {
    renderCard();
    fireEvent.click(screen.getByLabelText('Expand thread'));
    fireEvent.click(screen.getByLabelText('Close thread'));
    expect(screen.queryByTestId('thread-modal')).toBeNull();
    expect(screen.getByLabelText('Expand thread')).not.toBeNull();
    expect(document.querySelectorAll('[data-comment-card-id]').length).toBe(1);
  });

  it('shows the body unclamped once expanded', () => {
    // The reason expansion exists: a clamped body hides exactly the tables and fenced blocks the
    // reader expanded the thread to see.
    renderCard();
    const before = screen.getByText('This needs revision.').closest('.mdr-comment-md')!;
    expect(before.className).toContain('line-clamp-4');
    fireEvent.click(screen.getByLabelText('Expand thread'));
    const after = screen.getByText('This needs revision.').closest('.mdr-comment-md')!;
    expect(after.className).not.toContain('line-clamp-4');
  });
});
