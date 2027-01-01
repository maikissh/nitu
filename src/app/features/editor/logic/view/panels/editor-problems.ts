import {
  Diagnostic,
  forEachDiagnostic,
  linter,
  nextDiagnostic,
  setDiagnostics,
} from '@codemirror/lint';
import { EditorState, Extension, Text, TransactionSpec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';

import { Severity, WebProblem } from '../../../../../data/models';
import { texts } from '../../../../../texts/texts';
import { problemMessage } from '../../../../../texts/web-problems';

export interface EditorProblem {
  from: number;
  to: number;
  code: string;
  message: string;
  problem?: WebProblem;
  severity: Severity;
}

type ShownDiagnostic = Diagnostic & { problem?: WebProblem };

export const SEND_PROBLEM_EVENT = 'nt-send-problem';

const SEND_BUTTON = '.cm-tooltip-lint .cm-diagnosticAction';

export const problemMarks: Extension = [
  linter(null),
  keymap.of([
    { key: 'F8', run: nextDiagnostic },
    { key: 'Tab', run: focusSendButton },
  ]),
];

export function problemsSpec(
  state: EditorState,
  problems: readonly EditorProblem[],
): TransactionSpec | null {
  const length = state.doc.length;
  const wanted = problems.map(({ from, to, code, message, problem, severity }) => {
    const diagnostic: ShownDiagnostic = {
      from: Math.min(from, length),
      to: Math.min(to, length),
      severity,
      source: code,
      message,
      problem,
      renderMessage: (view) => renderProblem(view, diagnostic),
    };
    return diagnostic;
  });
  return keyOf(wanted) === keyOf(shownProblems(state)) ? null : setDiagnostics(state, wanted);
}

export function shownProblems(state: EditorState): EditorProblem[] {
  const shown: EditorProblem[] = [];
  forEachDiagnostic(state, (diagnostic, from, to) => shown.push(shownProblem(diagnostic, from, to)));
  return shown;
}

function shownProblem(diagnostic: ShownDiagnostic, from: number, to: number): EditorProblem {
  const { source, message, problem, severity } = diagnostic;
  const shown = { from, to, code: source ?? '', message, severity: toSeverity(severity) };
  return problem ? { ...shown, problem } : shown;
}

export function problemLines(text: Text, from: number, to: number): { line: number; endLine?: number } {
  const { number: line } = text.lineAt(from);
  const end = to > from && text.lineAt(to).from === to ? to - 1 : to;
  const endLine = text.lineAt(end).number;
  return endLine > line ? { line, endLine } : { line };
}

function focusSendButton(view: EditorView): boolean {
  const { from, to } = view.state.selection.main;
  const button = view.dom.querySelector<HTMLElement>(SEND_BUTTON);
  if (!button || !shownProblems(view.state).some((found) => found.from === from && found.to === to)) {
    return false;
  }
  button.focus();
  return true;
}

function renderProblem(view: EditorView, diagnostic: ShownDiagnostic): Node {
  const document = view.dom.ownerDocument;
  const text = document.createElement('span');
  text.textContent = problemMessage(diagnostic);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cm-diagnosticAction';
  button.textContent = texts().shortcuts.labels['send-to-agent'];
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', () => requestSend(view, diagnostic));
  button.addEventListener('keydown', (event) => moveFromButton(view, event));
  const code = document.createElement('span');
  code.className = 'cm-problemCode';
  code.textContent = diagnostic.source ?? '';
  const footer = document.createElement('span');
  footer.className = 'cm-problemFooter';
  footer.append(code, button);
  const content = document.createDocumentFragment();
  content.append(text, footer);
  return content;
}

function requestSend(view: EditorView, diagnostic: ShownDiagnostic): void {
  forEachDiagnostic(view.state, (found, from, to) => {
    if (found === diagnostic) {
      const detail = shownProblem(diagnostic, from, to);
      view.dom.dispatchEvent(new CustomEvent(SEND_PROBLEM_EVENT, { bubbles: true, detail }));
    }
  });
}

function toSeverity(severity: Diagnostic['severity']): Severity {
  return severity === 'warning' ? 'warning' : 'error';
}

function moveFromButton(view: EditorView, event: KeyboardEvent): void {
  if (event.key !== 'Tab' && event.key !== 'Escape') {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  const buttons = [...view.dom.querySelectorAll<HTMLElement>(SEND_BUTTON)];
  const next = buttons.indexOf(event.target as HTMLElement) + (event.shiftKey ? -1 : 1);
  if (event.key === 'Tab' && buttons[next]) {
    buttons[next].focus();
  } else {
    view.focus();
  }
}

function keyOf(
  problems: readonly {
    from: number;
    to: number;
    source?: string;
    code?: string;
    severity: string;
    message: string;
    problem?: WebProblem;
  }[],
): string {
  return JSON.stringify(
    problems
      .map(({ from, to, source, code, severity, message, problem }) =>
        JSON.stringify([from, to, source ?? code, severity, problem ?? message]),
      )
      .sort(),
  );
}
