import {
  checkTypeConfig,
  checkWebFiles,
  findTypeConfigs,
} from '../../../../data/files/language/type-errors';
import { CodeError, LanguageId, TypeSetup } from '../../../../data/models';

export interface CheckedProject {
  setup: TypeSetup['status'] | 'off' | null;
  results: ReadonlyMap<string, readonly CodeError[]>;
  missing: readonly string[];
  angularMissing: readonly string[];
  web: readonly CodeError[];
  failure: unknown;
}

type Typed = Omit<CheckedProject, 'web'>;

const WEB_LANGUAGES: readonly LanguageId[] = ['html', 'css', 'scss'];
const NOTHING_TYPED: Typed = {
  setup: 'off',
  results: new Map(),
  missing: [],
  angularMissing: [],
  failure: null,
};

export interface Run {
  root: string;
  id: number;
  cancelled: boolean;
  typed: boolean;
}

export async function checkProject(
  run: Run,
  installed: ReadonlySet<LanguageId>,
  previous: CheckedProject | undefined,
): Promise<CheckedProject | null> {
  run.typed = installed.has('typescript');
  const typed = run.typed ? await checkTypes(run, previous) : NOTHING_TYPED;
  if (!typed) {
    return null;
  }
  let { failure } = typed;
  let web: readonly CodeError[] = [];
  if (WEB_LANGUAGES.some((language) => installed.has(language))) {
    try {
      const result = await checkWebFiles(run.root, run.id);
      if (run.cancelled || result.status === 'cancelled') {
        return null;
      }
      web = result.errors;
    } catch (error) {
      if (run.cancelled) {
        return null;
      }
      failure ??= error;
      web = previous?.web ?? [];
    }
  }
  return { ...typed, web, failure };
}

export function failedCheck(previous: CheckedProject | undefined, failure: unknown): CheckedProject {
  return {
    setup: previous?.setup ?? null,
    results: previous?.results ?? new Map(),
    missing: previous?.missing ?? [],
    angularMissing: previous?.angularMissing ?? [],
    web: previous?.web ?? [],
    failure,
  };
}

async function checkTypes(run: Run, previous: CheckedProject | undefined): Promise<Typed | null> {
  const setup = await findTypeConfigs(run.root);
  if (run.cancelled) {
    return null;
  }
  if (setup.status !== 'ready') {
    const missing = setup.status === 'no-typescript' ? setup.missing : [];
    return { ...NOTHING_TYPED, setup: setup.status, missing };
  }
  const results = new Map<string, readonly CodeError[]>();
  let failure: unknown = null;
  for (const config of setup.configs) {
    try {
      const result = await checkTypeConfig(run.root, config, run.id);
      if (run.cancelled || result.status === 'cancelled') {
        return null;
      }
      results.set(config, result.errors);
    } catch (error) {
      if (run.cancelled) {
        return null;
      }
      failure ??= error;
      const before = previous?.results.get(config);
      if (before) {
        results.set(config, before);
      }
    }
  }
  const { missing, angularMissing } = setup;
  return { setup: 'ready', results, missing, angularMissing, failure };
}
