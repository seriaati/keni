import { createContext, useCallback, useContext, useState, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';

// Floating UI must render inside the open modal <dialog>: everything outside it is inert,
// even popovers drawn above it in the top layer.
export const OverlayRootContext = createContext<HTMLElement | null>(null);

export function useOverlayRoot(): HTMLElement {
  return useContext(OverlayRootContext) ?? document.body;
}

// Ref for a popover="manual" element that should be open while mounted. The top layer
// keeps it above dialogs and unclipped by a dialog's overflow or transform.
export function topLayerRef<T extends HTMLElement>(ref?: RefObject<T | null>) {
  return (el: T | null) => {
    if (ref) ref.current = el;
    // Disconnected when portaled into a dialog that closed in the same commit (a toast shown
    // on submit); showPopover would throw. The portal moves to the next root and shows there.
    if (el?.isConnected && !el.matches(':popover-open')) el.showPopover();
  };
}

const openDialogs: HTMLDialogElement[] = [];
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Returns the unregister function
export function registerDialog(dialog: HTMLDialogElement): () => void {
  openDialogs.push(dialog);
  listeners.forEach((l) => l());
  return () => {
    openDialogs.splice(openDialogs.indexOf(dialog), 1);
    listeners.forEach((l) => l());
  };
}

export function topDialog(): HTMLDialogElement | null {
  return openDialogs.at(-1) ?? null;
}

export function useTopDialog(): HTMLDialogElement | null {
  return useSyncExternalStore(subscribe, topDialog);
}

// Opens a <dialog> modally for as long as it is mounted. The dialog is returned once open:
// render the content only then, so autoFocus inside it runs on a visible element.
export function useModalDialog() {
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const ref = useCallback((el: HTMLDialogElement) => {
    // Chrome won't let cancel be vetoed on a repeated Esc without user activation, so the
    // dialog can close while the parent still has it open; open state belongs to the parent
    const reopen = () => el.showModal();
    el.addEventListener('close', reopen);
    el.showModal();
    const unregister = registerDialog(el);
    setDialog(el);
    return () => {
      el.removeEventListener('close', reopen);
      unregister();
      // Before React removes it, so the browser returns focus to the opener
      el.close();
    };
  }, []);
  return [dialog, ref] as const;
}

// Backdrop clicks land on the <dialog> itself, but so do clicks on its padding,
// so the pointer position decides.
export function isOutside(e: { clientX: number; clientY: number }, el: Element): boolean {
  const r = el.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}
