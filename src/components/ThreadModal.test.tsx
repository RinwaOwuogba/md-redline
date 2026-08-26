// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { ThreadModal } from './ThreadModal';

afterEach(cleanup);

describe('ThreadModal', () => {
  it('renders nothing when closed', () => {
    render(<ThreadModal open={false} onClose={() => {}}>body</ThreadModal>);
    expect(screen.queryByTestId('thread-modal')).toBeNull();
  });

  it('renders its children when open', () => {
    render(<ThreadModal open onClose={() => {}}>the thread body</ThreadModal>);
    expect(screen.getByText('the thread body')).not.toBeNull();
  });

  it('is announced as a modal dialog', () => {
    render(<ThreadModal open onClose={() => {}} title="Thread on “anchor”">x</ThreadModal>);
    const dlg = screen.getByRole('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(dlg.getAttribute('aria-label')).toBe('Thread on “anchor”');
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<ThreadModal open onClose={onClose}>x</ThreadModal>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not listen for Escape while closed', () => {
    const onClose = vi.fn();
    render(<ThreadModal open={false} onClose={onClose}>x</ThreadModal>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on a backdrop click', () => {
    const onClose = vi.fn();
    render(<ThreadModal open onClose={onClose}>x</ThreadModal>);
    fireEvent.click(screen.getByTestId('thread-modal'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does NOT close when the click lands inside the panel', () => {
    // The case this guards: a click inside the thread must never discard it, or a reply being
    // typed is lost by an ordinary mis-click.
    const onClose = vi.fn();
    render(<ThreadModal open onClose={onClose}><span>inside</span></ThreadModal>);
    fireEvent.click(screen.getByText('inside'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes from the close button', () => {
    const onClose = vi.fn();
    render(<ThreadModal open onClose={onClose}>x</ThreadModal>);
    fireEvent.click(screen.getByLabelText('Close thread'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('is vertically centred and capped, so the app header cannot cover it', () => {
    // It used to be items-start with the backdrop scrolling, which put the panel under the
    // sticky header and clipped the top of the thread.
    render(<ThreadModal open onClose={() => {}}>x</ThreadModal>);
    const backdrop = screen.getByTestId('thread-modal');
    expect(backdrop.className).toContain('items-center');
    expect(backdrop.className).not.toContain('items-start');
    const panel = backdrop.firstElementChild as HTMLElement;
    expect(panel.className).toContain('max-h-[85vh]');
  });

  it('scrolls the panel body, not the backdrop', () => {
    render(<ThreadModal open onClose={() => {}}>x</ThreadModal>);
    const backdrop = screen.getByTestId('thread-modal');
    expect(backdrop.className).not.toContain('overflow-y-auto');
    const body = backdrop.querySelector('.overflow-y-auto');
    expect(body).not.toBeNull();
  });
});
