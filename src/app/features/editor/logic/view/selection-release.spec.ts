import { EditorView } from '@codemirror/view';

import { releaseSelection, releaseSelectionOnBlur } from './selection-release';

describe('releaseSelection', () => {
  let content: HTMLElement;
  let other: HTMLElement;

  beforeEach(() => {
    content = document.createElement('div');
    content.contentEditable = 'true';
    content.tabIndex = 0;
    content.textContent = 'alfa';
    other = document.createElement('button');
    other.textContent = 'a.txt';
    document.body.append(content, other);
    document.getSelection()?.removeAllRanges();
  });

  afterEach(() => {
    content.remove();
    other.remove();
  });

  it('removes the caret left in the text when the focus goes elsewhere', () => {
    other.focus();
    document.getSelection()!.collapse(content.firstChild, 2);

    releaseSelection(content);

    expect(document.getSelection()!.rangeCount).toBe(0);
  });

  it('keeps the caret while the text is still the active element', () => {
    content.focus();
    document.getSelection()!.collapse(content.firstChild, 2);

    releaseSelection(content);

    expect(document.getSelection()!.anchorOffset).toBe(2);
  });

  it('keeps a selection that is outside the text', () => {
    other.focus();
    document.getSelection()!.collapse(other.firstChild, 1);

    releaseSelection(content);

    expect(document.getSelection()!.anchorNode).toBe(other.firstChild);
  });

  it('does nothing without a selection', () => {
    other.focus();
    document.getSelection()!.removeAllRanges();

    releaseSelection(content);

    expect(document.getSelection()!.rangeCount).toBe(0);
  });

  it('releases the caret when the editor loses the focus', () => {
    const view = new EditorView({ doc: 'alfa', extensions: releaseSelectionOnBlur });
    document.body.append(view.dom);
    view.contentDOM.focus();
    document.getSelection()!.collapse(view.contentDOM.firstChild, 0);

    view.contentDOM.blur();

    expect(document.getSelection()!.rangeCount).toBe(0);
    view.destroy();
  });
});
