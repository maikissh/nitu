import { LanguageId } from '../../models';

export type LanguageGroup = 'language' | 'framework';

export interface Language {
  id: LanguageId;
  name: string;
  group: LanguageGroup;
  icon: `lang-${LanguageId}`;
  requires: LanguageId | null;
  package: string;
  available: boolean;
}

export const LANGUAGE_GROUPS: readonly { id: LanguageGroup; name: string }[] = [
  { id: 'language', name: 'Lenguajes' },
  { id: 'framework', name: 'Frameworks' },
];

export const LANGUAGES: readonly Language[] = [
  language('typescript', 'TypeScript', 'typescript', true),
  language('javascript', 'JavaScript', 'typescript', true),
  language('html', 'HTML', 'html', true),
  language('css', 'CSS', 'css', true),
  language('scss', 'SCSS', 'scss', true),
  language('java', 'Java', 'java', true),
  { ...language('angular', 'Angular', 'angular', true), group: 'framework', requires: 'typescript' },
  { ...language('spring-boot', 'Spring Boot', 'java', true), group: 'framework', requires: 'java' },
];

const EXTENSIONS: readonly [RegExp, LanguageId][] = [
  [/\.([cm]?ts|tsx)$/i, 'typescript'],
  [/\.([cm]?js|jsx)$/i, 'javascript'],
  [/\.html$/i, 'html'],
  [/(?<!\.min)\.css$/i, 'css'],
  [/\.scss$/i, 'scss'],
];

export function isLanguageId(value: unknown): value is LanguageId {
  return LANGUAGES.some((language) => language.id === value);
}

export function languageOfPath(path: string): LanguageId | null {
  return EXTENSIONS.find(([extension]) => extension.test(path))?.[1] ?? null;
}

export function languagesUsedBy(files: readonly string[]): ReadonlySet<LanguageId> {
  return new Set(files.map(languageOfPath).filter((id) => id !== null));
}

export function activationFor(
  id: LanguageId,
  chosen: ReadonlySet<LanguageId>,
  catalog: readonly Language[] = LANGUAGES,
): LanguageId[] {
  const required = catalog.find((language) => language.id === id)?.requires;
  return required && !chosen.has(required)
    ? [...activationFor(required, chosen, catalog), id]
    : [id];
}

export function removalFor(
  id: LanguageId,
  chosen: ReadonlySet<LanguageId>,
  catalog: readonly Language[] = LANGUAGES,
): LanguageId[] {
  const dependents = catalog.filter(
    (language) => language.requires === id && chosen.has(language.id),
  );
  return [id, ...dependents.flatMap((language) => removalFor(language.id, chosen, catalog))];
}

export function formatDependency(
  ids: readonly LanguageId[],
  catalog: readonly Language[] = LANGUAGES,
): string {
  const found = catalog.filter((language) => ids.includes(language.id));
  return found
    .filter((language) => language.requires && ids.includes(language.requires))
    .map((language) => {
      const required = found.find((other) => other.id === language.requires)!;
      return `${language.name} necesita ${required.name}.`;
    })
    .join(' ');
}

function language(
  id: LanguageId,
  name: string,
  used: string,
  available = false,
): Language {
  return { id, name, group: 'language', icon: `lang-${id}`, requires: null, package: used, available };
}
