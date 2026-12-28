import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Text } from '@codemirror/state';

import { EditorDocument } from '../../logic/documents/editor-document';
import { EditorDocuments } from '../../logic/documents/editor-documents';
import { MarkdownEditor } from './markdown-editor';

function markdown(path: string): EditorDocument {
  return {
    path,
    revision: signal(0),
    state: { doc: Text.of([`# ${path}`]) },
    formattedScroll: 0,
  } as unknown as EditorDocument;
}

async function open(document: EditorDocument) {
  const fixture = TestBed.createComponent(MarkdownEditor);
  fixture.componentRef.setInput('document', document);
  const page = () => fixture.nativeElement.querySelector('.markdown-editor__page') as HTMLElement;
  const shows = async (name: string) => {
    fixture.detectChanges();
    await vi.waitFor(() => expect(page().textContent).toContain(name));
    await fixture.whenStable();
  };
  await shows(document.path);
  return { fixture, page, shows };
}

function scrollTo(page: HTMLElement, top: number): void {
  page.scrollTop = top;
  page.dispatchEvent(new Event('scroll'));
}

describe('MarkdownEditor', () => {
  it('comes back to where each document was left', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: EditorDocuments, useValue: {} }] });
    const first = markdown('/p/a.md');
    const second = markdown('/p/b.md');

    const editor = await open(first);
    scrollTo(editor.page(), 120);
    editor.fixture.componentRef.setInput('document', second);
    await editor.shows(second.path);
    expect(editor.page().scrollTop).toBe(0);
    editor.fixture.destroy();

    const again = await open(first);
    expect(again.page().scrollTop).toBe(120);
  });
});
