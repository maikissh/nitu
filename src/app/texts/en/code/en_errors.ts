import type { errors as base } from '../../es/code/es_errors';

const runInstall = 'run “npm install”';

const kind = (warning: boolean): string => (warning ? 'Warning' : 'Error');

export const errors: typeof base = {
  listLabel: 'Project errors',
  offTitle: 'Error checking is off',
  offText: 'Errors aren’t checked in this project.',
  turnOn: 'Turn it back on',
  checkHelp: 'Code from this folder will be run.',
  javaCheckHelp: 'Its build will be run and may download dependencies.',
  stopAsking: 'Stop asking',
  stopAskingHelp: 'Applies to every folder you open',
  toInstall: 'Still to install',
  preparingJava: 'Preparing the Java project…',
  noneAtAll: 'No errors',
  noTypeScriptErrors: 'No TypeScript errors',
  noJavaScriptErrors: 'No JavaScript errors',
  nothingToCheck: 'There’s nothing to check',
  noTypeScriptConfig: 'This project has no TypeScript configuration',
  noTypeScript: `TypeScript isn’t installed in this project: ${runInstall}`,
  noNode: 'Node wasn’t found',
  requestNotSupported: 'Not supported',
  notInstalledIn: (name: string, folders: readonly string[]) =>
    `${name} isn’t installed in ${folders.map((folder) => `“${folder}”`).join(', ')}: ${runInstall}.`,
  counts: (errors: number, warnings: number) =>
    [
      errors && `${errors} ${errors === 1 ? 'error' : 'errors'}`,
      warnings && `${warnings} ${warnings === 1 ? 'warning' : 'warnings'}`,
    ]
      .filter(Boolean)
      .join(' and '),
  kind,
  row: (warning: boolean, file: string, line: number, message: string) =>
    `${kind(warning)}, ${file}, line ${line}: ${message}`,
  webServerName: 'HTML and styles',
  inFile: (file) => `(in ${file})`,
  serverCrashed: (name: string) =>
    `The ${name} server closed twice: errors only show up when the project is checked.`,
  serverFailed: (name: string, reason: string) => `The ${name} server isn’t working. ${reason}`,
  javaCrashed: 'The Java server closed twice: press “Refresh” to try again.',
  javaUnloaded: (detail: string) => `Couldn’t load the Java project: ${detail}`,
  javaSeeBuildFile: 'see the error in its build file.',
  javaBuildInTerminal: 'check that it builds from a terminal.',
};
