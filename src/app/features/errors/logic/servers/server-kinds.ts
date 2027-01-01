import { InjectionToken } from '@angular/core';
import { Text } from '@codemirror/state';

import {
  ServerEvent,
  StartedServer,
  findLanguageServer,
  startLanguageServer,
} from '../../../../data/files/language/language-server';
import { ErrorSource, LanguageId } from '../../../../data/models';
import { languageOfPath } from '../../../../data/settings/languages/languages';
import { EditorProblem } from '../../../editor/logic/view/panels/editor-problems';
import { texts } from '../../../../texts/texts';
import { Diagnostic, languageIdFor, toProblems } from './protocol/language-text';

export interface ServerKind {
  source: ErrorSource;
  name: string;
  languageIdFor: (path: string, installed: ReadonlySet<LanguageId>) => string | null;
  find: (project: string, file: string) => Promise<string | null>;
  start: (
    project: string,
    installation: string,
    listen: (event: ServerEvent) => void,
  ) => Promise<StartedServer>;
  problems: (text: Text, diagnostics: readonly Diagnostic[]) => EditorProblem[];
}

const WEB_LANGUAGES: readonly LanguageId[] = ['html', 'css', 'scss'];

const ANGULAR_FILES: readonly [RegExp, string][] = [
  [/\.ts$/i, 'typescript'],
  [/\.html$/i, 'html'],
];

export const TYPESCRIPT_SERVER: ServerKind = {
  source: 'typescript',
  name: 'TypeScript',
  languageIdFor: (path, installed) => {
    const language = languageOfPath(path);
    return language && installed.has(language) ? languageIdFor(path) : null;
  },
  find: (project, file) => findLanguageServer('typescript', project, file),
  start: (project, installation, listen) =>
    startLanguageServer('typescript', project, installation, listen),
  problems: (text, diagnostics) => toProblems(text, diagnostics, 'TS'),
};

export const ANGULAR_SERVER: ServerKind = {
  source: 'angular',
  name: 'Angular',
  languageIdFor: (path, installed) => {
    if (!installed.has('angular')) {
      return null;
    }
    return ANGULAR_FILES.find(([extension]) => extension.test(path))?.[1] ?? null;
  },
  find: (project, file) => findLanguageServer('angular', project, file),
  start: (project, installation, listen) =>
    startLanguageServer('angular', project, installation, listen),
  problems: (text, diagnostics) => toProblems(text, diagnostics, 'TS'),
};

export const WEB_SERVER: ServerKind = {
  source: 'web',
  get name() {
    return texts().errors.webServerName;
  },
  languageIdFor: (path, installed) => {
    const language = languageOfPath(path);
    return language && WEB_LANGUAGES.includes(language) && installed.has(language)
      ? language
      : null;
  },
  find: (project, file) => findLanguageServer('web', project, file),
  start: (project, installation, listen) =>
    startLanguageServer('web', project, installation, listen),
  problems: (text, diagnostics) => toProblems(text, diagnostics, '', true),
};

export const SERVER_KINDS = new InjectionToken<readonly ServerKind[]>('SERVER_KINDS', {
  providedIn: 'root',
  factory: () => [TYPESCRIPT_SERVER, ANGULAR_SERVER, WEB_SERVER],
});
