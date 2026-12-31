import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { Text } from '@codemirror/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { DataStore } from '../../../../data/data-store';
import { texts } from '../../../../texts/texts';
import { AgentSending } from '../../../terminals/logic/agent-sending';
import { EditorDocument } from '../../logic/documents/editor-document';
import { EditorDocuments } from '../../logic/documents/editor-documents';
import { MarkdownEditor } from './markdown-editor';

function markdown(path: string, lines = [`# ${path}`]): EditorDocument {
  return {
    project: '/p',
    path,
    revision: signal(0),
    state: { doc: Text.of(lines) },
    formattedScroll: 0,
  } as unknown as EditorDocument;
}

const send = vi.fn(async () => {});

function setUp(): void {
  send.mockClear();
  TestBed.configureTestingModule({
    providers: [
      { provide: EditorDocuments, useValue: { edit: () => {}, editing: () => {}, settle: () => {} } },
      { provide: AgentSending, useValue: { send } },
    ],
  });
}

async function open(document: EditorDocument, shown = document.path) {
  const fixture = TestBed.createComponent(MarkdownEditor);
  fixture.componentRef.setInput('document', document);
  const page = () => fixture.nativeElement.querySelector('.markdown-editor__page') as HTMLElement;
  const shows = async (name: string) => {
    fixture.detectChanges();
    await vi.waitFor(() => expect(page().textContent).toContain(name));
    await fixture.whenStable();
  };
  await shows(shown);
  return { fixture, page, shows };
}

function scrollTo(page: HTMLElement, top: number): void {
  page.scrollTop = top;
  page.dispatchEvent(new Event('scroll'));
}

describe('MarkdownEditor', () => {
  it('comes back to where each document was left', async () => {
    setUp();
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

  describe('menu and sending', () => {
    const NOTE = ['---', 'title: x', '---', '', 'primera linea', '', 'segunda linea'];

    beforeEach(() => {
      setUp();
      HTMLElement.prototype.showPopover = () => {};
      document.execCommand = vi.fn(() => true);
      Range.prototype.getClientRects = () => [new DOMRect()] as unknown as DOMRectList;
      Range.prototype.getBoundingClientRect = () => new DOMRect();
      vi.stubGlobal('ClipboardEvent', Event);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      clearMocks();
    });

    async function note() {
      const editor = await open(markdown('/p/a.md', NOTE), 'segunda');
      const host = editor.fixture.nativeElement as HTMLElement;
      document.body.append(host);
      const text = () => host.querySelector('.ProseMirror') as HTMLElement;
      const settle = async () => {
        editor.fixture.detectChanges();
        await editor.fixture.whenStable();
      };
      const openMenu = async () => {
        const event = new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 5,
          clientY: 5,
        });
        text().querySelector('p')!.dispatchEvent(event);
        await settle();
        return event;
      };
      const menu = () => host.querySelector('nt-context-menu');
      const button = (name: string) =>
        [...menu()!.querySelectorAll('button')].find(
          (candidate) =>
            (candidate.getAttribute('aria-label') ?? candidate.textContent!).includes(name),
        )!;
      const choose = async (name: string) => {
        await openMenu();
        button(name).click();
        await settle();
      };
      return { ...editor, host, text, menu, openMenu, choose };
    }

    function ctrlL(target: HTMLElement, repeat = false): KeyboardEvent {
      const event = new KeyboardEvent('keydown', {
        key: 'l',
        code: 'KeyL',
        ctrlKey: true,
        repeat,
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      return event;
    }

    const FIRST_LINE = 'a.md:5\n```\nprimera linea\n```\n';

    it('replaces the native menu with the toolbar options and five actions', async () => {
      const editor = await note();

      const event = await editor.openMenu();

      expect(event.defaultPrevented).toBe(true);
      const names = (selector: string) =>
        [...editor.host.querySelectorAll(selector)].map((button) => button.getAttribute('aria-label'));
      expect(names('.context-menu__action')).toEqual(
        names('.markdown-editor__toolbar button').filter((name) => name !== 'Casilla'),
      );
      expect(
        [...editor.host.querySelectorAll('.context-menu__label')].map((label) => label.textContent),
      ).toEqual(['Casilla', 'Cortar', 'Copiar', 'Pegar', 'Enviar al agente']);
      editor.fixture.destroy();
    });

    it('formats the block and gives the focus back to the text', async () => {
      const editor = await note();

      await editor.choose(texts().editor.tools['heading-2']);

      expect(editor.menu()).toBeNull();
      expect(editor.text().querySelector('h2')?.textContent).toBe('primera linea');
      expect(document.activeElement).toBe(editor.text());
      editor.fixture.destroy();
    });

    it('sends the block of the cursor with the lines of the file, from the menu and Ctrl + L', async () => {
      const editor = await note();

      await editor.choose('Enviar al agente');
      const event = ctrlL(editor.text());
      ctrlL(editor.text(), true);

      expect(event.defaultPrevented).toBe(true);
      expect(send.mock.calls).toEqual([
        ['/p', FIRST_LINE],
        ['/p', FIRST_LINE],
      ]);
      editor.fixture.destroy();
    });

    it('sends with the chosen keys at once, even if the text editor uses them', async () => {
      mockIPC((command) => (command === 'read_data_file' ? { kind: 'missing' } : undefined));
      await TestBed.inject(DataStore).load();
      const editor = await note();
      const press = (key: string, code: string, modifiers: KeyboardEventInit) => {
        const init = { key, code, bubbles: true, cancelable: true, ...modifiers };
        const event = new KeyboardEvent('keydown', init);
        editor.text().dispatchEvent(event);
      };

      const saved = await TestBed.inject(DataStore).setShortcuts({
        'send-to-agent': ['Ctrl', 'Alt', '1'],
      });
      expect(saved).toBe(true);
      ctrlL(editor.text());
      expect(send).not.toHaveBeenCalled();
      press('1', 'Digit1', { ctrlKey: true, altKey: true });

      expect(send.mock.calls).toEqual([['/p', FIRST_LINE]]);
      expect(editor.text().querySelector('h1')).toBeNull();
      editor.fixture.destroy();
    });

    it('does not cut or copy with nothing marked', async () => {
      const editor = await note();

      await editor.choose('Cortar');
      await editor.choose('Copiar');

      expect(document.execCommand).not.toHaveBeenCalled();
      editor.fixture.destroy();
    });

    it.each([
      ['the text', { html: '', text: 'pegado ' }],
      ['the HTML before the text', { html: '<p>pegado </p>', text: 'otro' }],
    ])('pastes %s of the system clipboard', async (_, content) => {
      mockIPC((command) => (command === 'read_clipboard' ? content : undefined));
      const editor = await note();

      await editor.choose('Pegar');

      await vi.waitFor(() =>
        expect(editor.text().querySelector('p')?.textContent).toContain('pegado'),
      );
      expect(editor.text().textContent).not.toContain('otro');
      editor.fixture.destroy();
    });

    it('leaves the text alone with an empty clipboard', async () => {
      const read = vi.fn((_command: string) => ({ html: '', text: '' }));
      mockIPC(read);
      const editor = await note();
      const before = editor.text().textContent;

      await editor.choose('Pegar');

      await vi.waitFor(() =>
        expect(read.mock.calls.map(([command]) => command)).toContain('read_clipboard'),
      );
      expect(editor.text().textContent).toBe(before);
      editor.fixture.destroy();
    });

    it('says why the clipboard could not be read', async () => {
      mockIPC(() => Promise.reject({ code: 'clipboardFailed', cause: { code: 'noReason' } }));
      const editor = await note();

      await editor.choose('Pegar');

      await vi.waitFor(() =>
        expect(editor.host.querySelector('[role="alert"]')?.textContent).toContain(
          'No se ha podido leer el portapapeles',
        ),
      );
      editor.fixture.destroy();
    });

    describe('spelling', () => {
      let suggest: () => Promise<string[]>;
      let saved: boolean;

      beforeEach(() => {
        suggest = async () => ['primera', 'primero'];
        saved = true;
        document.elementFromPoint = () => null;
        mockIPC((command, args) => {
          if (command === 'check_spelling') {
            return (args as { words: string[] }).words.filter((word) => word === 'primra');
          }
          return command === 'suggest_spelling' ? suggest() : undefined;
        });
        vi.spyOn(TestBed.inject(DataStore), 'addOwnWord').mockImplementation(async () => saved);
        vi.spyOn(TestBed.inject(DataStore), 'removeOwnWord').mockImplementation(async () => saved);
      });

      afterEach(() => {
        vi.restoreAllMocks();
        Reflect.deleteProperty(document, 'elementFromPoint');
      });

      const rightClick = () =>
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 });

      async function misspelled(line = 'una **primra** linea') {
        const editor = await open(markdown('/p/a.md', [line]), 'linea');
        const host = editor.fixture.nativeElement as HTMLElement;
        document.body.append(host);
        const text = () => host.querySelector('.ProseMirror') as HTMLElement;
        const mark = () => text().querySelector('.spelling-mistake') as HTMLElement | null;
        await vi.waitFor(() => expect(mark()).not.toBeNull());
        const openMenu = async () => {
          mark()!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
          mark()!.dispatchEvent(rightClick());
          await editor.fixture.whenStable();
        };
        const lead = () =>
          [...host.querySelectorAll('.context-menu__lead button')].map((entry) =>
            entry.textContent!.trim(),
          );
        const choose = async (name: string) => {
          [...host.querySelectorAll<HTMLButtonElement>('nt-context-menu button')]
            .find((entry) => entry.textContent!.trim().startsWith(name))!
            .click();
          await editor.fixture.whenStable();
        };
        const openByKeyboard = async () => {
          text().dispatchEvent(rightClick());
          await editor.fixture.whenStable();
        };
        return { ...editor, host, text, openMenu, openByKeyboard, lead, choose };
      }

      it('offers the suggestions when they arrive and writes the chosen one in bold', async () => {
        const editor = await misspelled();

        await editor.openMenu();
        await vi.waitFor(() =>
          expect(editor.lead()).toEqual(['primera', 'primero', 'Añadir al diccionario']),
        );
        await editor.choose('primera');

        expect(editor.text().querySelector('strong')?.textContent).toBe('primera');
        editor.fixture.destroy();
      });

      it('offers them from the keyboard for the word of the cursor', async () => {
        const editor = await misspelled('primra linea');

        await editor.openByKeyboard();

        await vi.waitFor(() => expect(editor.lead()).toContain('primera'));
        editor.fixture.destroy();
      });

      it('ignores the suggestions of a menu that has been closed', async () => {
        let answer!: (words: string[]) => void;
        suggest = () => new Promise((resolve) => (answer = resolve));
        const editor = await misspelled();

        await editor.openMenu();
        await editor.choose('Copiar');
        answer(['primera']);
        await editor.openMenu();

        expect(editor.lead()).not.toContain('primera');
        editor.fixture.destroy();
      });

      async function own(line: string) {
        vi.spyOn(TestBed.inject(DataStore), 'ownWords').mockReturnValue(['Nitu']);
        const editor = await open(markdown('/p/a.md', [line]), 'linea');
        const host = editor.fixture.nativeElement as HTMLElement;
        document.body.append(host);
        const paragraph = () => host.querySelector('.ProseMirror p') as HTMLElement;
        const lead = () =>
          [...host.querySelectorAll('.context-menu__lead button')].map((entry) =>
            entry.textContent!.trim(),
          );
        const openMenu = async (button: 0 | 2, x = 5) => {
          if (button === 2) {
            paragraph().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button }));
          }
          paragraph().dispatchEvent(
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: 5 }),
          );
          await editor.fixture.whenStable();
        };
        const remove = async () => {
          host.querySelector<HTMLButtonElement>('.context-menu__lead button')!.click();
          await editor.fixture.whenStable();
        };
        return { ...editor, host, lead, openMenu, remove };
      }

      it('offers to remove an own word, which is not marked, from the keyboard', async () => {
        const editor = await own('nitu linea');

        await editor.openMenu(0);
        expect(editor.lead()).toEqual(['Quitar del diccionario']);
        await editor.remove();

        expect(TestBed.inject(DataStore).removeOwnWord).toHaveBeenCalledWith('nitu');
        expect(editor.host.querySelector('[role="alert"]')).toBeNull();
        editor.fixture.destroy();
      });

      it('offers it for the own word under the right click and not beside it', async () => {
        vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue({ pos: 2, inside: 0, affinity: 1 });
        Range.prototype.getClientRects = () =>
          [{ left: 0, right: 10, top: 0, bottom: 10 }] as unknown as DOMRectList;
        const editor = await own('nitu linea');

        await editor.openMenu(2);
        expect(editor.lead()).toEqual(['Quitar del diccionario']);
        await editor.openMenu(2, 50);
        expect(editor.lead()).toEqual([]);
        editor.fixture.destroy();
      });

      it('says that a word could not be removed from the dictionary', async () => {
        saved = false;
        const editor = await own('nitu linea');

        await editor.openMenu(0);
        await editor.remove();

        await vi.waitFor(() =>
          expect(editor.host.querySelector('[role="alert"]')?.textContent).toContain('«nitu»'),
        );
        editor.fixture.destroy();
      });

      it('says that a word could not be added to the dictionary', async () => {
        saved = false;
        const editor = await misspelled();

        await editor.openMenu();
        await editor.choose('Añadir al diccionario');

        await vi.waitFor(() =>
          expect(editor.host.querySelector('[role="alert"]')?.textContent).toContain('«primra»'),
        );
        editor.fixture.destroy();
      });
    });
  });
});
