import {
  SearchQuery,
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  searchPanelOpen,
  setSearchQuery,
} from '@codemirror/search';
import { StateEffect, StateField } from '@codemirror/state';
import { EditorView, Panel, runScopeHandlers } from '@codemirror/view';

import { texts } from '../../../../../texts/texts';

type Option = 'caseSensitive' | 'wholeWord' | 'regexp';

const ICONS = {
  expand: 'm9 18 6-6-6-6',
  previous: 'm5 12 7-7 7 7M12 19V5',
  next: 'M12 5v14m7-7-7 7-7-7',
  close: 'M18 6 6 18M6 6l12 12',
  replace:
    'M14 4a2 2 0 0 1 2-2M16 10a2 2 0 0 1-2-2M20 2a2 2 0 0 1 2 2M22 8a2 2 0 0 1-2 2M3 7l3 3 3-3M6 10V5a3 3 0 0 1 3-3h1M4 14h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z',
  replaceAll:
    'M14 14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2M14 4a2 2 0 0 1 2-2M16 10a2 2 0 0 1-2-2M20 14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2M20 2a2 2 0 0 1 2 2M22 8a2 2 0 0 1-2 2M3 7l3 3 3-3M6 10V5a3 3 0 0 1 3-3h1M4 14h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z',
  caseSensitive: 'm3 15 4-8 4 8M4 13h6M15 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M21 9v6',
  wholeWord:
    'M4 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M10 9v6M14 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M14 7v8M22 17v1c0 .5-.5 1-1 1H3c-.5 0-1-.5-1-1v-1',
  regexp:
    'M17 3v10m-4.33-7.5 8.66 5m-8.66 0 8.66-5M9 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2z',
};

const OPTIONS: readonly Option[] = ['caseSensitive', 'wholeWord', 'regexp'];

const showReplaceRow = StateEffect.define<boolean>();

export const replaceRowShown = StateField.define<boolean>({
  create: () => false,
  update(shown, transaction) {
    if (!searchPanelOpen(transaction.state)) {
      return false;
    }
    return transaction.effects.reduce((value, effect) => (effect.is(showReplaceRow) ? effect.value : value), shown);
  },
});

function icon(document: Document, path: string): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const line = document.createElementNS(namespace, 'path');
  svg.setAttribute('class', 'cm-search__icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

export function editorSearchPanel(view: EditorView): Panel {
  const document = view.dom.ownerDocument;
  let query = getSearchQuery(view.state);

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] => {
    const created = document.createElement(tag);
    created.className = className;
    return created;
  };
  const button = (label: string, action: () => void, className = 'cm-search__button') => {
    const created = element('button', className);
    created.type = 'button';
    created.title = label;
    created.setAttribute('aria-label', label);
    created.addEventListener('click', action);
    return created;
  };
  const iconButton = (name: keyof typeof ICONS, label: string, action: () => void, className?: string) => {
    const created = button(label, action, className);
    created.append(icon(document, ICONS[name]));
    return created;
  };
  const input = (label: string, value: string) => {
    const created = element('input', 'cm-search__input');
    created.value = value;
    created.placeholder = label;
    created.setAttribute('aria-label', label);
    created.autocomplete = 'off';
    created.spellcheck = false;
    return created;
  };

  const find = input(texts().common.search, query.search);
  find.setAttribute('main-field', 'true');
  const replacement = input(texts().editor.findReplace.replace, query.replace);

  const commit = (change: Partial<Record<Option, boolean>> = {}) => {
    const next = new SearchQuery({
      search: find.value,
      replace: replacement.value,
      caseSensitive: query.caseSensitive,
      wholeWord: query.wholeWord,
      regexp: query.regexp,
      ...change,
    });
    if (!next.eq(query)) {
      query = next;
      view.dispatch({ effects: setSearchQuery.of(next) });
    }
  };
  find.addEventListener('input', () => commit());
  replacement.addEventListener('input', () => commit());

  const toggles = OPTIONS.map((option) => {
    const toggle = iconButton(option, texts().editor.findReplace[option], () => {
      commit({ [option]: !query[option] });
      paint();
    }, 'cm-search__toggle');
    return { option, toggle };
  });
  const paint = () => {
    for (const { option, toggle } of toggles) {
      toggle.setAttribute('aria-pressed', String(query[option]));
    }
  };

  const findBox = element('div', 'cm-search__box');
  findBox.append(find, ...toggles.map(({ toggle }) => toggle));
  const replaceBox = element('div', 'cm-search__box');
  replaceBox.append(replacement);
  const replaceRow = element('div', 'cm-search__row cm-search__row--replace');
  replaceRow.hidden = !view.state.field(replaceRowShown, false);
  const replaceActions = element('div', 'cm-search__actions');
  replaceActions.append(
    iconButton('replace', texts().editor.findReplace.replace, () => replaceNext(view)),
    iconButton('replaceAll', texts().editor.findReplace.replaceAll, () => replaceAll(view)),
  );
  replaceRow.append(replaceBox, replaceActions);

  const expand = iconButton('expand', texts().editor.findReplace.showReplace, () => {
    replaceRow.hidden = !replaceRow.hidden;
    view.dispatch({ effects: showReplaceRow.of(!replaceRow.hidden) });
    expand.setAttribute('aria-expanded', String(!replaceRow.hidden));
    (replaceRow.hidden ? find : replacement).focus();
  }, 'cm-search__button cm-search__expand');
  expand.setAttribute('aria-expanded', String(!replaceRow.hidden));

  const findRow = element('div', 'cm-search__row');
  const findActions = element('div', 'cm-search__actions');
  findActions.append(
    iconButton('previous', texts().editor.findReplace.previous, () => findPrevious(view)),
    iconButton('next', texts().editor.findReplace.next, () => findNext(view)),
    iconButton('close', texts().common.close, () => closeSearchPanel(view)),
  );
  findRow.append(findBox, findActions);

  const rows = element('div', 'cm-search__rows');
  rows.append(findRow, replaceRow);
  const dom = element('div', 'cm-search');
  if (!view.state.readOnly) {
    dom.append(expand);
  }
  dom.append(rows);
  dom.addEventListener('keydown', (event) => {
    if (runScopeHandlers(view, event, 'search-panel')) {
      event.preventDefault();
    } else if (event.key === 'Enter' && event.target === find) {
      event.preventDefault();
      (event.shiftKey ? findPrevious : findNext)(view);
    } else if (event.key === 'Enter' && event.target === replacement) {
      event.preventDefault();
      replaceNext(view);
    }
  });
  paint();

  return {
    dom,
    mount: () => find.select(),
    update: (update) => {
      const next = getSearchQuery(update.state);
      if (!next.eq(query)) {
        query = next;
        find.value = next.search;
        replacement.value = next.replace;
        paint();
      }
    },
  };
}

export function toggleSearchPanel(view: EditorView): boolean {
  return searchPanelOpen(view.state) ? closeSearchPanel(view) : openSearchPanel(view);
}
