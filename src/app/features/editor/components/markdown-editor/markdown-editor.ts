import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { openPreview } from '../../../../data/files/contents/preview';
import { formatAgentMessage } from '../../../../data/terminals/agents/agent-message';
import { isWebLink, openWebLink } from '../../../../data/terminals/session/web-links';
import { suggestSpelling } from '../../../../data/settings/editor/spell-checker';
import { isOwnWord } from '../../../../data/settings/editor/spelling-settings';
import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuAction, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { captureKeydown, shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { AgentSending } from '../../../terminals/logic/agents/agent-sending';
import { EditorDocument } from '../../logic/documents/contents/editor-document';
import { EditorDocuments } from '../../logic/documents/registry/editor-documents';
import { CheckedWords } from '../../logic/markdown/spelling/checked-words';
import { splitFrontMatter } from '../../logic/markdown/blocks/front-matter';
import { headingAt } from '../../logic/markdown/blocks/heading-anchor';
import { linkedPath } from '../../logic/markdown/resources/linked-path';
import {
  FormatAction,
  MarkdownDocument,
  createMarkdownDocument,
} from '../../logic/markdown/markdown-document';
import { markedPassage } from '../../logic/markdown/selection/marked-passage';
import { SpelledWord } from '../../logic/markdown/spelling/spelled-words';
import { editorMenuItems } from '../../logic/view/panels/editor-menu';
import { LinkCard } from '../link-card/link-card';

const MAX_SUGGESTIONS = 5;
const REPORT_DELAY_MS = 300;
const SUGGESTION = 'suggestion-';

interface OpenMenu {
  x: number;
  y: number;
  word: SpelledWord | null;
  own: boolean;
}

interface ShownLink {
  address: string;
  place: DOMRect;
}

interface Tool {
  action: FormatAction;
  glyph?: string;
  icon?: IconName;
  starts?: boolean;
}

const TOOLS: readonly Tool[] = [
  { action: 'paragraph', glyph: '¶' },
  { action: 'heading-1', glyph: 'H1' },
  { action: 'heading-2', glyph: 'H2' },
  { action: 'heading-3', glyph: 'H3' },
  { action: 'bold', starts: true },
  { action: 'italic' },
  { action: 'strike', glyph: 'S' },
  { action: 'code', icon: 'code' },
  { action: 'bullet-list', icon: 'list', starts: true },
  { action: 'ordered-list', icon: 'list-ordered' },
  { action: 'task-list', icon: 'square-check' },
  { action: 'quote', icon: 'quote', starts: true },
];

function toolTexts(tool: Tool): Tool & { label: string; text?: string } {
  const { code, tools, boldGlyph, italicGlyph } = texts().editor;
  const label = tool.action === 'code' ? code : tools[tool.action];
  const glyphs: Partial<Record<FormatAction, string>> = { bold: boldGlyph, italic: italicGlyph };
  return { ...tool, label, text: tool.glyph ?? glyphs[tool.action] };
}

@Component({
  selector: 'nt-markdown-editor',
  imports: [Button, ContextMenu, Icon, LinkCard],
  templateUrl: './markdown-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'markdown-editor',
    '(contextmenu)': 'openMenu($event)',
    '(document:keydown)': 'trackCommandKey($event)',
    '(document:keyup)': 'trackCommandKey($event)',
  },
})
export class MarkdownEditor {
  protected readonly texts = texts;
  private readonly documents = inject(EditorDocuments);
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private readonly sending = inject(AgentSending);
  private readonly store = inject(DataStore);
  private readonly checkedWords = inject(CheckedWords);
  private readonly system = systemFor(navigator.userAgent);
  private view: MarkdownDocument | null = null;
  private shown: EditorDocument | null = null;
  private head = '';
  private build = 0;
  private rightPressed = false;

  readonly document = input.required<EditorDocument>();

  protected readonly tools = computed(() => TOOLS.map(toolTexts));
  private readonly label = computed(() =>
    texts().editor.contentOf(fileName(this.document().path)),
  );
  private readonly spelling = computed(() =>
    this.store.spellCheck()
      ? this.checkedWords.spellingFor(this.store.spellingLanguages(), this.store.ownWords())
      : null,
  );
  protected readonly failed = signal(false);
  protected readonly following = signal(false);
  protected readonly link = signal<ShownLink | null>(null);
  protected readonly menuFailure = signal<string | null>(null);
  private readonly suggestions = signal<readonly string[]>([]);
  protected readonly menuItems = computed<MenuItem[]>(() => {
    const [first, ...rest] = editorMenuItems(this.store.shortcuts(), this.system);
    const task: MenuItem = { id: 'task-list', label: texts().editor.tools['task-list'], icon: 'square-check' };
    return [task, { ...first, separated: true }, ...rest];
  });
  protected readonly menuActions = computed<MenuAction[]>(() =>
    this.tools()
      .filter(({ action }) => action !== 'task-list')
      .map(({ action, label, icon, text }) => ({ id: action, label, icon, text })),
  );
  protected readonly menu = signal<OpenMenu | null>(null);
  protected readonly menuLead = computed<MenuItem[]>(() => {
    const menu = this.menu();
    if (!menu?.word) {
      return [];
    }
    return menu.own
      ? [{ id: 'remove-word', label: texts().editor.removeWord, icon: 'x' }]
      : [
          ...this.suggestions().map((label, index) => ({ id: SUGGESTION + index, label })),
          { id: 'add-word', label: texts().editor.addWord, icon: 'plus' },
        ];
  });
  protected readonly suggestionsToCome = computed(() => {
    const menu = this.menu();
    return menu?.word && !menu.own ? MAX_SUGGESTIONS : 0;
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    inject(DestroyRef).onDestroy(captureKeydown(host, (event) => this.onKeydown(event)));
    afterRenderEffect(() => {
      const document = this.document();
      document.revision();
      untracked(() => void this.render(document));
    });
    effect(() => {
      const label = this.label();
      untracked(() => this.view?.setLabel(label));
    });
    effect(() => {
      const spelling = this.spelling();
      untracked(() => this.view?.setSpelling(spelling));
    });
    inject(DestroyRef).onDestroy(() => {
      this.settleShown();
      this.build++;
      void this.view?.destroy();
    });
  }

  protected format(action: FormatAction): void {
    this.view?.format(action);
  }

  private onKeydown(event: KeyboardEvent): void {
    this.rightPressed = false;
    if (shortcutFor(event, this.store.shortcuts(), this.system)?.id !== 'send-to-agent') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) {
      this.send();
    }
  }

  protected pressInPage(event: MouseEvent): void {
    this.rightPressed = event.button === 2;
    if (this.rightPressed && this.view) {
      event.preventDefault();
      this.view.moveCursorOutOfSelection(event.clientX, event.clientY);
    }
  }

  protected openMenu(event: MouseEvent): void {
    if (!this.view || !this.page().nativeElement.contains(event.target as Node)) {
      return;
    }
    event.preventDefault();
    this.menuFailure.set(null);
    const clicked = this.rightPressed ? { x: event.clientX, y: event.clientY } : undefined;
    const under = this.view.wordUnder(clicked);
    const own = !!under && isOwnWord(this.store.ownWords(), under.text);
    const word = own ? under : this.view.misspelledAt(this.rightPressed ? event.target : undefined);
    this.rightPressed = false;
    this.view.focus();
    const at = event.clientX ? { x: event.clientX, y: event.clientY } : this.view.cursorPlace();
    const menu = { ...at, word, own };
    this.suggestions.set([]);
    this.menu.set(menu);
    if (word && !own) {
      void this.suggest(menu, word);
    }
  }

  protected chooseInMenu(id: string): void {
    const word = this.menu()?.word;
    this.menu.set(null);
    const view = this.view;
    if (!view) {
      return;
    }
    view.focus();
    const tool = TOOLS.find(({ action }) => action === id);
    if (tool) {
      view.format(tool.action);
    } else if (word && id.startsWith(SUGGESTION)) {
      view.replaceWord(word, this.suggestions()[Number(id.slice(SUGGESTION.length))]);
    } else if (word && id === 'add-word') {
      void this.addWord(word.text);
    } else if (word && id === 'remove-word') {
      void this.removeWord(word.text);
    } else if (id === 'send') {
      this.send();
    } else if (id === 'paste') {
      view.paste().catch((reason: unknown) => this.menuFailure.set(failureText(reason)));
    } else if (id === 'cut' || id === 'copy') {
      view.takeSelection(id);
    }
  }

  protected trackCommandKey(event: KeyboardEvent | MouseEvent): void {
    this.following.set(isCommandKeyHeld(event, this.system));
  }

  protected followLink(event: MouseEvent): void {
    const link = (event.target as HTMLElement).closest('a');
    if (!link) {
      return;
    }
    event.preventDefault();
    const address = link.getAttribute('href') ?? '';
    if (isCommandKeyHeld(event, this.system)) {
      this.follow(address);
    } else {
      this.link.set({ address, place: link.getClientRects()[0] ?? link.getBoundingClientRect() });
    }
  }

  protected follow(address: string): void {
    this.link.set(null);
    this.menuFailure.set(null);
    this.openLink(address).catch((reason: unknown) => this.menuFailure.set(failureText(reason)));
  }

  private async openLink(address: string): Promise<void> {
    const { shown } = this;
    if (address.startsWith('#')) {
      this.goToHeading(address);
    } else if (isWebLink(address)) {
      await openWebLink(address);
    } else if (shown) {
      const path = linkedPath(shown.project, shown.path, address);
      if (path === null) {
        this.menuFailure.set(texts().editor.linkNotOpened(address));
      } else if (!(await this.store.openTab(shown.project, path))) {
        this.menuFailure.set(texts().editor.tabs.notSaved);
      }
    }
  }

  private goToHeading(anchor: string): void {
    const page = this.page().nativeElement;
    const headings = [...page.querySelectorAll('h1, h2, h3, h4, h5, h6')];
    const heading = headings[headingAt(headings.map(({ textContent }) => textContent ?? ''), anchor)];
    if (heading) {
      page.scrollTop += heading.getBoundingClientRect().top - page.getBoundingClientRect().top;
    }
  }

  protected keepScroll(): void {
    this.link.set(null);
    if (this.shown) {
      this.shown.formattedScroll = this.page().nativeElement.scrollTop;
    }
  }

  private async suggest(menu: OpenMenu, word: SpelledWord): Promise<void> {
    const current = () => this.menu() === menu && this.view?.holdsWord(word);
    try {
      const suggestions = await suggestSpelling(this.store.spellingLanguages(), word.text);
      if (current()) {
        this.suggestions.set(suggestions.slice(0, MAX_SUGGESTIONS));
      }
    } catch (reason) {
      if (current()) {
        this.menuFailure.set(failureText(reason));
      }
    }
  }

  private async addWord(word: string): Promise<void> {
    if (!(await this.store.addOwnWord(word))) {
      this.menuFailure.set(texts().editor.wordNotAdded(word));
    }
  }

  private async removeWord(word: string): Promise<void> {
    if (!(await this.store.removeOwnWord(word))) {
      this.menuFailure.set(texts().editor.wordNotRemoved(word));
    }
  }

  private send(): void {
    const { view, shown } = this;
    if (!view || !shown) {
      return;
    }
    const passage = markedPassage(this.head, view.markedBlocks());
    void this.sending.send(shown.project, formatAgentMessage(shown.project, shown.path, passage));
  }

  private settleShown(): void {
    if (this.shown) {
      this.documents.settle(this.shown);
    }
  }

  private async imageAddress(
    { project, path }: EditorDocument,
    source: string,
    build: number,
  ): Promise<string | null> {
    const image = linkedPath(project, path, source);
    return image && `${await openPreview(project, image)}?${build}`;
  }

  private async render(document: EditorDocument): Promise<void> {
    this.settleShown();
    const build = ++this.build;
    const page = this.page().nativeElement;
    this.shown = null;
    this.menu.set(null);
    this.link.set(null);
    this.menuFailure.set(null);
    await this.view?.destroy();
    this.view = null;
    if (build !== this.build || !document.state) {
      return;
    }
    page.replaceChildren();
    const root = page.appendChild(window.document.createElement('div'));
    const { head, body } = splitFrontMatter(document.state.doc.toString());
    try {
      const view: MarkdownDocument = await createMarkdownDocument(
        root,
        body,
        untracked(this.label),
        (text) => {
          if (build === this.build) {
            this.documents.edit(document, head + text);
          }
        },
        {
          delay: REPORT_DELAY_MS,
          edited: () => {
            if (build === this.build) {
              this.documents.editing(document, () => head + view.markdown(), view.flush);
            }
          },
        },
        (source) => this.imageAddress(document, source, build),
      );
      if (build !== this.build) {
        await view.destroy();
        return;
      }
      this.view = view;
      view.setLabel(untracked(this.label));
      view.setSpelling(untracked(this.spelling));
      this.head = head;
      this.failed.set(false);
      const left = document.formattedScroll;
      page.scrollTop = left;
      this.shown = document;
      const reached = page.scrollTop;
      void view.imagesSettled().then(() => {
        if (build === this.build && page.scrollTop === reached) {
          page.scrollTop = left;
        }
      });
    } catch {
      this.failed.set(true);
    }
  }
}
