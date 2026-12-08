/**
 * Modal / Dialog 無障礙焦點鎖定與還原 Action
 * 掛載時記錄觸發元素並將焦點移入容器內第一個可聚焦元素，
 * 透過 Tab / Shift+Tab 循環焦點，卸載時自動還原原焦點。
 *
 * @param {HTMLElement} node
 */
export function focusTrap(node) {
  const previousFocus =
    typeof document !== "undefined" ? document.activeElement : null;

  const FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "select:not([disabled])",
    "input:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(", ");

  const getFocusableElements = () =>
    Array.from(node.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
      if (!(el instanceof HTMLElement)) return false;
      return !el.hasAttribute("inert") && el.offsetParent !== null;
    });

  const focusInitial = () => {
    const focusables = getFocusableElements();
    if (focusables.length > 0) {
      focusables[0].focus({ preventScroll: true });
    } else {
      node.focus({ preventScroll: true });
    }
  };

  // 等待過渡或 DOM 繪製就緒後再執行首次聚焦
  const rafId =
    typeof requestAnimationFrame !== "undefined"
      ? requestAnimationFrame(focusInitial)
      : null;

  const handleKeydown = (e) => {
    if (e.key !== "Tab") return;

    const focusables = getFocusableElements();
    if (focusables.length === 0) {
      e.preventDefault();
      node.focus({ preventScroll: true });
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (e.shiftKey) {
      if (active === first || !node.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !node.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  };

  node.addEventListener("keydown", handleKeydown);

  return {
    destroy() {
      if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(rafId);
      }
      node.removeEventListener("keydown", handleKeydown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    },
  };
}
