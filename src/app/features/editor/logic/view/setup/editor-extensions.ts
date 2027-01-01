import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, Extension, StateEffect } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { classHighlighter } from '@lezer/highlight';

import { EditorSettings } from '../../../../../data/models';
import { revealBeforeTyping } from '../selection/cursor-visibility';
import { editorPhrases } from './editor-phrases';
import { editorSearchPanel, replaceRowShown, toggleSearchPanel } from '../panels/editor-search-panel';
import { problemMarks } from '../panels/editor-problems';
import { releaseSelectionOnBlur } from '../selection/selection-release';

export type EditorBehaviour = Pick<EditorSettings, 'lineWrapping' | 'tabSize'>;

const lineWrapping = new Compartment();
const indentation = new Compartment();

export function editorExtensions(behaviour: EditorBehaviour): Extension {
  return [
    BASE_EXTENSIONS,
    editorPhrases(),
    lineWrapping.of(wrappingFor(behaviour)),
    indentation.of(indentationFor(behaviour)),
  ];
}

export function viewerExtensions(behaviour: EditorBehaviour): Extension {
  return [
    VIEWER_EXTENSIONS,
    editorPhrases(),
    lineWrapping.of(wrappingFor(behaviour)),
    indentation.of(indentationFor(behaviour)),
  ];
}

export function editorBehaviourEffects(behaviour: EditorBehaviour): StateEffect<unknown>[] {
  return [
    lineWrapping.reconfigure(wrappingFor(behaviour)),
    indentation.reconfigure(indentationFor(behaviour)),
  ];
}

function wrappingFor({ lineWrapping: wraps }: EditorBehaviour): Extension {
  return wraps ? EditorView.lineWrapping : [];
}

function indentationFor({ tabSize }: EditorBehaviour): Extension {
  return tabSize === null
    ? []
    : [EditorState.tabSize.of(tabSize), indentUnit.of(' '.repeat(tabSize))];
}

const SHARED_EXTENSIONS: Extension = [
  revealBeforeTyping,
  releaseSelectionOnBlur,
  highlightActiveLineGutter(),
  highlightSpecialChars(),
  highlightActiveLine(),
  EditorView.contentAttributes.of({ autocorrect: 'off', autocapitalize: 'off' }),
];

const VIEWER_EXTENSIONS: Extension = [SHARED_EXTENSIONS, keymap.of(defaultKeymap)];

const BASE_EXTENSIONS: Extension = [
  SHARED_EXTENSIONS,
  lineNumbers(),
  history(),
  bracketMatching(),
  syntaxHighlighting(classHighlighter),
  search({ createPanel: editorSearchPanel }),
  replaceRowShown,
  problemMarks,
  keymap.of([{ key: 'Mod-f', run: toggleSearchPanel, scope: 'editor search-panel' }, ...searchKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
];
