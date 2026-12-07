import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { OverlayRootContext, isOutside, useModalDialog } from '../../lib/overlay';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const CLOSE_MS = 260;
const DISMISS_DISTANCE = 80;
const DISMISS_VELOCITY = 0.5; // px/ms
// Movement before deciding whether a touch is a sheet drag or a scroll/tap
const SLOP = 8;

function scrollableAncestor(node: EventTarget | null, root: HTMLElement): HTMLElement | null {
  for (let el = node instanceof Element ? node : null; el && el !== root; el = el.parentElement) {
    if (el instanceof HTMLElement && el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

export function BottomSheet({ open, onClose, children }: BottomSheetProps) {
  const [mounted, setMounted] = useState(open);
  // Keep the last content around so it doesn't vanish during the exit animation
  const [content, setContent] = useState(children);

  if (open && !mounted) setMounted(true);
  if (open && content !== children) setContent(children);

  useEffect(() => {
    if (open || !mounted) return;
    const id = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(id);
  }, [open, mounted]);

  if (!mounted) return null;

  return <OpenBottomSheet open={open} onClose={onClose}>{open ? children : content}</OpenBottomSheet>;
}

// Mounted from opening until the exit animation ends; `open` is false while it slides out
function OpenBottomSheet({ open, onClose, children }: BottomSheetProps) {
  const [dialog, dialogRef] = useModalDialog();
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ startX: number; startY: number; startT: number; scroller: HTMLElement | null; active: boolean } | null>(null);
  const pressedBackdrop = useRef(false);

  const close = () => { if (open) onClose(); };
  const onBackdrop = (e: React.PointerEvent<HTMLDialogElement>) =>
    e.target === e.currentTarget && isOutside(e, e.currentTarget);

  // Native listeners: touchmove must be non-passive to stop the content scrolling while the sheet is dragged
  useEffect(() => {
    const el = dialog;
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      drag.current = e.touches.length === 1
        ? { startX: t.clientX, startY: t.clientY, startT: e.timeStamp, scroller: scrollableAncestor(e.target, el), active: false }
        : null;
    };
    const onMove = (e: TouchEvent) => {
      const d = drag.current;
      if (!d) return;
      const t = e.touches[0];
      if (!d.active) {
        const dx = t.clientX - d.startX;
        const dy = t.clientY - d.startY;
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
        // Upward, sideways, or inside content that can still scroll up: leave it to the browser
        if (dy <= 0 || Math.abs(dx) > dy || (d.scroller && d.scroller.scrollTop > 0)) {
          drag.current = null;
          return;
        }
        d.active = true;
        d.startY = t.clientY;
        setDragging(true);
      }
      e.preventDefault();
      setDragY(Math.max(0, t.clientY - d.startY));
    };
    const onEnd = (e: TouchEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d?.active) return;
      setDragging(false);
      const dy = e.type === 'touchcancel' ? 0 : Math.max(0, e.changedTouches[0].clientY - d.startY);
      const velocity = dy / Math.max(1, e.timeStamp - d.startT);
      if (dy > DISMISS_DISTANCE || (dy > 20 && velocity > DISMISS_VELOCITY)) onClose();
      else setDragY(0);
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [dialog, onClose]);

  return createPortal(
    <dialog
      ref={dialogRef}
      className={`bottom-sheet${open ? '' : ' bottom-sheet-closing'}`}
      style={{
        transform: open ? `translateY(${dragY}px)` : 'translateY(100%)',
        transition: dragging ? 'none' : `transform ${CLOSE_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
      onCancel={(e) => { e.preventDefault(); close(); }}
      // Keeps page-level Escape shortcuts (such as clearing a selection) from also firing
      onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}
      // Press and release both on the backdrop: the release of the long press that opened the sheet doesn't count
      onPointerDown={(e) => { pressedBackdrop.current = onBackdrop(e); }}
      onPointerUp={(e) => { if (pressedBackdrop.current && onBackdrop(e)) close(); }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {dialog && (
        <OverlayRootContext value={dialog}>
          <div className="bottom-sheet-handle">
            <span />
          </div>
          {children}
        </OverlayRootContext>
      )}
    </dialog>,
    document.body,
  );
}
