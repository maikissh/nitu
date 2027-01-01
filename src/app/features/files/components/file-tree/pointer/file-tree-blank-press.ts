export function blurOnBlankPress(event: MouseEvent, tree: HTMLElement): void {
  const target = event.target as Element;
  const onScrollbar = target === tree && event.offsetX >= tree.clientWidth;
  if (event.button !== 0 || onScrollbar || target.closest('.file-tree__row')) {
    return;
  }
  event.preventDefault();
  (document.activeElement as HTMLElement | null)?.blur();
}
