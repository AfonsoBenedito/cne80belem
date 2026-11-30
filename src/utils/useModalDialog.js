import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], details > summary, button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Modal behaviour for a panel rendered over the page: focus moves into it on open (the panel
// itself, so phones don't raise the keyboard over a bottom sheet), Tab stays inside, Escape
// closes, page scroll is locked, and focus returns to whatever opened it.
export function useModalDialog(panelRef, onClose, triggerRef) {
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const opener = triggerRef?.current ?? document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.focus({ preventScroll: true });
    // The dialogs live inside page content. Leave only the path to the active panel interactive.
    const background = [];
    for (let branch = panel; branch && branch !== document.body; branch = branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling !== branch && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.setAttribute('inert', '');
          background.push(sibling);
        }
      }
    }

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) =>
        el.tabIndex >= 0 && !el.matches(':disabled') && el.offsetParent !== null && !el.closest('details:not([open]) > :not(summary)')
      );
      if (!items.length) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!items.includes(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('keydown', handleKey);
      for (const sibling of background) sibling.removeAttribute('inert');
      document.body.style.overflow = prevOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [panelRef, triggerRef]);
}
