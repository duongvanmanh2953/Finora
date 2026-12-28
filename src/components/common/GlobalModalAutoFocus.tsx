import { useEffect } from 'react';

/**
 * GlobalModalAutoFocus:
 * Automatically focuses the first interactive text/number input inside any modal,
 * dialog, or drawer whenever it opens, across all devices (mobile and desktop).
 */
export function GlobalModalAutoFocus() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const focusFirstInputInDialog = (dialog: HTMLElement) => {
      if (dialog.closest('[data-autofocus-input="false"]')) return;
      // Find candidate paper/content inside dialog
      const container =
        dialog.querySelector<HTMLElement>('.MuiDialog-paper, .MuiDrawer-paper, [role="document"]') || dialog;

      // If active element is already an interactive input inside this dialog, leave it alone
      if (
        document.activeElement &&
        container.contains(document.activeElement) &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      ) {
        return;
      }

      // Query for all input or textarea elements
      const inputs = Array.from(
        container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly])'
        )
      );

      for (const input of inputs) {
        // Check visibility
        const isVisible =
          input.offsetWidth > 0 ||
          input.offsetHeight > 0 ||
          input.getClientRects().length > 0 ||
          window.getComputedStyle(input).visibility !== 'hidden';

        if (isVisible) {
          try {
            input.focus({ preventScroll: false });
            // If input is non-empty, position cursor at the end or select
            if (typeof input.selectionStart === 'number' && input.type !== 'file') {
              const len = input.value.length;
              input.setSelectionRange(len, len);
            }
          } catch {
            // Ignore focus failures
          }
          break;
        }
      }
    };

    const handleCheckModals = () => {
      if (timer) clearTimeout(timer);
      // Wait for MUI modal open transition / mount to finish
      timer = setTimeout(() => {
        const openDialogs = document.querySelectorAll<HTMLElement>(
          '.MuiDialog-root:not([aria-hidden="true"]), .MuiDrawer-root:not([aria-hidden="true"]), [role="dialog"]:not([aria-hidden="true"])'
        );
        if (openDialogs.length > 0) {
          const topDialog = openDialogs[openDialogs.length - 1];
          focusFirstInputInDialog(topDialog);
        }
      }, 100);
    };

    const observer = new MutationObserver((mutations) => {
      let shouldCheck = false;
      for (const m of mutations) {
        if (m.type === 'childList' && m.addedNodes.length > 0) {
          shouldCheck = true;
          break;
        } else if (m.type === 'attributes' && (m.attributeName === 'aria-hidden' || m.attributeName === 'style')) {
          shouldCheck = true;
          break;
        }
      }
      if (shouldCheck) {
        handleCheckModals();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-hidden', 'style', 'class']
    });

    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, []);

  return null;
}
