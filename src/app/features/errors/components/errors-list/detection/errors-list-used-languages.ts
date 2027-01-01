import { readTextFile } from '../../../../../data/files/contents/text-files';
import { LanguageId } from '../../../../../data/models';
import { listProjectFiles } from '../../../../../data/search/project-search';
import { languagesUsedBy } from '../../../../../data/settings/languages/languages';
import { fileName, joinPath } from '../../../../../data/values/paths/file-paths';
import { declaresSpringBoot, isJavaBuildFile } from '../../../logic/java/diagnostics/java-diagnostics';
import { declaresAngular } from './errors-list-manifest';

export interface UsedLanguages {
  languages: ReadonlySet<LanguageId>;
  hasJavaBuild: boolean;
}

export async function findUsedLanguages(
  root: string,
  absent: ReadonlySet<LanguageId>,
): Promise<UsedLanguages> {
  const files = await listProjectFiles(root).catch(() => []);
  const languages = new Set(languagesUsedBy(files));
  const buildFiles = files.filter(isJavaBuildFile);
  if (buildFiles.length) {
    languages.add('java');
  }
  if (absent.has('spring-boot') && (await declaredIn(root, buildFiles, declaresSpringBoot))) {
    languages.add('spring-boot');
  }
  const manifests = files.filter(
    (each) => fileName(each) === 'package.json' && !each.includes('node_modules'),
  );
  if (absent.has('angular') && (await declaredIn(root, manifests, declaresAngular))) {
    languages.add('angular');
  }
  return { languages, hasJavaBuild: buildFiles.length > 0 };
}

async function declaredIn(
  root: string,
  files: readonly string[],
  declares: (text: string) => boolean,
): Promise<boolean> {
  for (const file of files) {
    const content = await readTextFile(joinPath(root, file)).catch(() => null);
    if (content?.kind === 'text' && declares(content.text)) {
      return true;
    }
  }
  return false;
}
