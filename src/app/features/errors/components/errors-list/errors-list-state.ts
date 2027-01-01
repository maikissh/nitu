import { LanguageId, TypeSetup } from '../../../../data/models';

const WEB_LANGUAGES: readonly LanguageId[] = ['html', 'css', 'scss'];

export type ListState =
  | 'checking'
  | 'noneAtAll'
  | 'noTypeScriptErrors'
  | 'noJavaScriptErrors'
  | 'nothingToCheck'
  | 'noTypeScriptConfig'
  | 'noTypeScript'
  | 'noNode';


export interface ListFacts {
  setup: TypeSetup['status'] | 'off' | null;
  installed: ReadonlySet<LanguageId>;
  checksJava: boolean;
  isPreparingJava: boolean;
  isDetectingLanguages: boolean;
  isChecking: boolean;
  hasFiles: boolean;
  hasOffer: boolean;
  hasFailure: boolean;
  hasServerFailures: boolean;
}

export function errorsListState(input: ListFacts): ListState | null {
  const { installed, checksJava } = input;
  if (input.isPreparingJava && !input.hasFiles) {
    return null;
  }
  if (![...WEB_LANGUAGES, 'typescript' as const, 'javascript' as const].some((id) => installed.has(id))) {
    if (input.isDetectingLanguages) {
      return 'checking';
    }
    if (input.hasFiles || input.hasOffer) {
      return null;
    }
    if (input.isChecking) {
      return 'checking';
    }
    if (checksJava) {
      return input.hasServerFailures ? null : 'noneAtAll';
    }
    return 'nothingToCheck';
  }
  const checksWeb = WEB_LANGUAGES.some((language) => installed.has(language));
  const checksOther = checksWeb || checksJava;
  switch (input.setup) {
    case 'no-config':
      if (checksOther) {
        break;
      }
      return 'noTypeScriptConfig';
    case 'no-typescript':
      if (checksJava || (checksWeb && input.hasFiles)) {
        break;
      }
      return 'noTypeScript';
    case 'no-node':
      return 'noNode';
  }
  if (input.hasFiles) {
    return null;
  }
  if (input.isChecking) {
    return 'checking';
  }
  if (input.hasFailure || (checksJava && input.hasServerFailures)) {
    return null;
  }
  if (installed.has('angular') || checksOther) {
    return 'noneAtAll';
  }
  return installed.has('typescript') ? 'noTypeScriptErrors' : 'noJavaScriptErrors';
}
