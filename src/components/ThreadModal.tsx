import { useEffect, type ReactNode } from 'react';

interface ThreadModalProps {
  open: boolean;
  onClose: () => void;
  /** Announced to screen readers; also the visible heading when given. */
  title?: string;
  children: ReactNode;
}

/**
 * An expanded view of a single comment thread.
 *
 * A rail card is narrow by necessity, so a thread carrying a table, a fenced block or a diagram is
 * unreadable in place: the body is clamped to four lines and rich content has nowhere to go. This
 * gives the thread room, so it reads as a conversation rather than a cramped note.
 *
 * Deliberately simple compared with MermaidFullscreenModal, which also owns pan/zoom and
 * anchor-to-SVG mapping. This one only needs to be a container: the thread itself is still an
 * ordinary CommentCard, so replies and the composer keep working with no duplicate implementation.
 */
export function ThreadModal({ open, onClose, title, children }: ThreadModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Stop the key here. Escape is also the document view's "clear selection" binding, and a
        // single press should close the thing on top, not both.
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ?? 'Comment thread'}
      data-testid="thread-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-8"
      // Only a click on the backdrop itself closes. Without the target check, a click that starts
      // inside the panel and drifts onto the backdrop (selecting text, for one) closes the thread
      // and loses whatever was being typed.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-border-subtle px-3 py-2">
          <span className="text-xs text-content-muted">{title ?? 'Comment thread'}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close thread"
            className="text-content-muted hover:text-content text-sm px-2 py-0.5 rounded"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-2">{children}</div>
      </div>
    </div>
  );
}
