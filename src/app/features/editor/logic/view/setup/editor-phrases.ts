import { untracked } from '@angular/core';
import { Compartment, EditorState, Extension, StateEffect } from '@codemirror/state';
import { EditorView, closeHoverTooltips } from '@codemirror/view';

import { fileName } from '../../../../../data/values/paths/file-paths';
import { texts } from '../../../../../texts/texts';

const phrases = new Compartment();
const contentLabel = new Compartment();

function phrasesNow(): Extension {
  return EditorState.phrases.of(untracked(texts).editor.phrases);
}

function labelFor(path: string): Extension {
  const label = untracked(texts).editor.contentOf(fileName(path));
  return EditorView.contentAttributes.of({ 'aria-label': label });
}

export function editorPhrases(): Extension {
  return phrases.of(phrasesNow());
}

export function editorContentLabel(path: string): Extension {
  return contentLabel.of(labelFor(path));
}

export function editorTextEffects(path: string): StateEffect<unknown>[] {
  return [
    phrases.reconfigure(phrasesNow()),
    contentLabel.reconfigure(labelFor(path)),
    closeHoverTooltips,
  ];
}
