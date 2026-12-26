const COMPOSING_KEY_CODE = 229;
const COMMITS = ['insertText', 'insertFromComposition'];

export function bindComposition(element: HTMLElement, send: (data: string) => void): void {
  let composing = false;
  const keep = (type: string, handle: (event: Event) => boolean) =>
    element.addEventListener(
      type,
      (event) => {
        if (handle(event)) {
          event.stopPropagation();
        }
      },
      true,
    );

  keep('keydown', (event) => {
    composing = (event as KeyboardEvent).keyCode === COMPOSING_KEY_CODE;
    return composing;
  });
  for (const type of ['compositionstart', 'compositionupdate', 'compositionend']) {
    keep(type, () => true);
  }
  keep('input', (event) => {
    const { inputType, data } = event as InputEvent;
    if (inputType.includes('CompositionText')) {
      return true;
    }
    if (!composing || !COMMITS.includes(inputType) || !data) {
      return false;
    }
    composing = false;
    send(data);
    (event.target as HTMLTextAreaElement).value = '';
    return true;
  });
}
