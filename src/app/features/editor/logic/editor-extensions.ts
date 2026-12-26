import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, syntaxHighlighting } from '@codemirror/language';
import { search, searchKeymap } from '@codemirror/search';
import { EditorState, Extension } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { classHighlighter } from '@lezer/highlight';

import { revealBeforeTyping } from './cursor-visibility';
import { EDITOR_PHRASES } from './editor-phrases';
import { releaseSelectionOnBlur } from './selection-release';

export const EDITOR_EXTENSIONS: Extension = [
  revealBeforeTyping,
  releaseSelectionOnBlur,
  EditorState.phrases.of(EDITOR_PHRASES),
  lineNumbers(),
  highlightActiveLineGutter(),
  highlightSpecialChars(),
  history(),
  bracketMatching(),
  syntaxHighlighting(classHighlighter),
  highlightActiveLine(),
  search(),
  keymap.of([...searchKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
  EditorView.lineWrapping,
  EditorView.contentAttributes.of({ autocorrect: 'off', autocapitalize: 'off' }),
];
