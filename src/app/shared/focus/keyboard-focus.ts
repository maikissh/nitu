const ARROWS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

const TYPING = 'input:not([type="checkbox"], [type="radio"]), textarea, [contenteditable="true"]';

export function movesFocus(event: KeyboardEvent): boolean {
  if (event.key === 'Tab') {
    return !event.ctrlKey && !event.altKey && !event.metaKey;
  }
  return ARROWS.has(event.key) && !(event.target instanceof Element && event.target.matches(TYPING));
}

export function showFocusOnlyWithKeyboard(root: HTMLElement): () => void {
  const onKeydown = (event: KeyboardEvent) => {
    if (movesFocus(event)) {
      root.classList.add('uses-keyboard');
    }
  };
  const onPointerdown = () => root.classList.remove('uses-keyboard');
  window.addEventListener('keydown', onKeydown, { capture: true });
  window.addEventListener('pointerdown', onPointerdown, { capture: true });
  return () => {
    window.removeEventListener('keydown', onKeydown, { capture: true });
    window.removeEventListener('pointerdown', onPointerdown, { capture: true });
    root.classList.remove('uses-keyboard');
  };
}
