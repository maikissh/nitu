const KEEPS_NATIVE_MENU = 'input, textarea, [contenteditable]:not([contenteditable="false"]), [data-terminal]';

export function keepsNativeMenu(target: EventTarget | null, selection: string): boolean {
  return selection !== '' || (target instanceof Element && !!target.closest(KEEPS_NATIVE_MENU));
}
