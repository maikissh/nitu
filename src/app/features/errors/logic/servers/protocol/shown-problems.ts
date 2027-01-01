import { ChangeSet, Text } from '@codemirror/state';

import { isRepeatedByHtmlCheck } from '../../../../../data/files/language/type-errors';
import { ErrorSource } from '../../../../../data/models';
import { findTextChange } from '../../../../editor/logic/documents/contents/text-change';
import { EditorProblem } from '../../../../editor/logic/view/panels/editor-problems';

export interface SourceResult {
  text: Text;
  problems: EditorProblem[];
}

export function mergeProblems(
  results: ReadonlyMap<ErrorSource, SourceResult | null>,
  text: Text,
): EditorProblem[] {
  const problems = new Map<string, EditorProblem>();
  const checksHtml = !!results.get('web')?.problems.length;
  for (const [source, result] of results) {
    for (const problem of result ? movedProblems(result.problems, result.text, text) : []) {
      const { from, to, code, message } = problem;
      if (source === 'angular' && checksHtml && isRepeatedByHtmlCheck(problem)) {
        continue;
      }
      const same = JSON.stringify([from, to, code, problem.problem ?? message]);
      if (problems.get(same)?.severity !== 'error') {
        problems.set(same, problem);
      }
    }
  }
  return [...problems.values()];
}

export function movedProblems(problems: EditorProblem[], from: Text, to: Text): EditorProblem[] {
  if (from === to || !problems.length) {
    return problems;
  }
  const changes = ChangeSet.of(findTextChange(from.toString(), to.toString()), from.length);
  return problems.map((problem) => {
    const start = changes.mapPos(problem.from, 1);
    return { ...problem, from: start, to: Math.max(start, changes.mapPos(problem.to, -1)) };
  });
}
