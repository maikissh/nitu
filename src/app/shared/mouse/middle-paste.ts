import { TEXT_PLACES } from '../context-menu/native-menu';

export function pasteWithMiddleClickOnlyInText(target: Window): () => void {
  const onMouseup = (event: MouseEvent) => {
    if (event.button === 1 && !(event.target instanceof Element && event.target.closest(TEXT_PLACES))) {
      event.preventDefault();
    }
  };
  target.addEventListener('mouseup', onMouseup, { capture: true });
  return () => target.removeEventListener('mouseup', onMouseup, { capture: true });
}
