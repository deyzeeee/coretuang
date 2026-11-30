// Syncs CSS :user-invalid with ARIA attributes and installs a fallback class where needed.
export function initAccessibleFormValidation(root: Document | HTMLElement = document): void {
  const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports?.('selector(:user-invalid)');
  const dirtyMap = new WeakMap<Element, { interacted: boolean; blurred: boolean }>();

  const linkError = (el: HTMLElement, shown: boolean) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const current = (el.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) current.push(errorId);
    if (current.length > 0) {
      el.setAttribute('aria-describedby', current.join(' '));
    } else {
      el.removeAttribute('aria-describedby');
    }
  };

  const syncControl = (target: EventTarget | null, forceDirty = false) => {
    if (!(target instanceof HTMLElement)) return;
    if (!target.matches('input, select, textarea')) return;
    const input = target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

    if (!supportsUserInvalid) {
      const state = dirtyMap.get(input) ?? { interacted: false, blurred: false };
      if (forceDirty) {
        state.interacted = true;
        state.blurred = true;
        dirtyMap.set(input, state);
      }
      const shouldShowInvalid = state.interacted && state.blurred && !input.validity.valid;
      input.classList.toggle('user-invalid-fallback', shouldShowInvalid);
      input.setAttribute('aria-invalid', shouldShowInvalid ? 'true' : 'false');
      linkError(input, shouldShowInvalid);
      return;
    }

    const isInvalid = input.matches(':user-invalid');
    input.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
    linkError(input, isInvalid);
  };

  root.addEventListener(
    'blur',
    (e) => {
      if (e.target instanceof HTMLElement) {
        const prev = dirtyMap.get(e.target) ?? { interacted: false, blurred: false };
        prev.blurred = true;
        dirtyMap.set(e.target, prev);
      }
      syncControl(e.target);
    },
    true
  );

  root.addEventListener('input', (e) => {
    if (e.target instanceof HTMLElement) {
      const prev = dirtyMap.get(e.target) ?? { interacted: false, blurred: false };
      prev.interacted = true;
      dirtyMap.set(e.target, prev);
    }
    syncControl(e.target);
  });

  root.addEventListener('change', (e) => syncControl(e.target));
  root.addEventListener('invalid', (e) => syncControl(e.target, true), true);
}
