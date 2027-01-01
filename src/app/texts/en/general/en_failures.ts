import { systemFor } from '../../../data/values/system/system';
import type { failures as base } from '../../es/general/es_failures';

const mac = systemFor(navigator.userAgent) === 'macos';
const onWindows = () => systemFor(navigator.userAgent) === 'windows';
const NODE_PROGRAMS: readonly string[] = ['Node', 'node', 'npm'];
const nodeHelp = (program: string) => {
  if (!NODE_PROGRAMS.includes(program)) {
    return '';
  }
  if (mac) {
    return ': install Node.js (in the terminal, “brew install node”) and reopen Nitu';
  }
  return onWindows()
    ? ': install Node.js (in PowerShell, “winget install OpenJS.NodeJS.LTS”) and reopen Nitu'
    : '';
};
const javaHelp = (version: number) => {
  if (mac) {
    return `install it (in the terminal, “brew install --cask temurin@${version}”) and reopen Nitu.`;
  }
  return onWindows()
    ? `install it (in PowerShell, “winget install EclipseAdoptium.Temurin.${version}.JDK”) and reopen Nitu.`
    : 'install it with your system’s package manager and reopen Nitu.';
};

export const failures: typeof base = {
  system: ({ detail }) => detail,
  noReason: 'it closed without saying why',

  nameInvalid: 'Type just a valid name',
  nameWithPath: 'Type a valid name, without “..” or full paths',
  nameTaken: 'Something with that name already exists',
  nameCharacter: ({ character }) => `Windows doesn’t allow “${character}” in names`,
  nameControlCharacter: 'Windows doesn’t allow control characters in names',
  nameReserved: ({ name }) => `“${name}” is a name reserved by Windows`,
  nameEnding: 'Windows doesn’t allow names ending in a dot or a space',
  nameTakenIn: ({ name, place }) => `There’s already a “${name}” in ${place}`,
  folderMissing: 'The folder doesn’t exist',
  notAFolder: 'This isn’t a folder',
  notAFile: 'this isn’t a file',
  readFolderDenied: 'You don’t have permission to read the folder',
  readFolderFailed: ({ cause }) => `Couldn’t read the folder: ${cause}`,
  createDenied: 'You don’t have permission to create here',
  createFailed: ({ cause }) => `Couldn’t create it: ${cause}`,
  renameFailed: ({ cause }) => `Couldn’t rename: ${cause}`,
  entryInUse: ({ name }) => `“${name}” is in use: close the terminals or programs that have it open`,
  duplicateFailed: ({ cause }) => `Couldn’t duplicate: ${cause}`,
  projectMissing: 'The project can’t be found',
  cannotMove: 'That can’t be moved',
  entryGone: ({ name }) => `“${name}” no longer exists`,
  destinationGone: 'The destination folder no longer exists',
  moveOutsideProject: 'You can only move within the project',
  moveProjectFolder: 'The project folder can’t be moved',
  moveGit: 'What’s inside “.git” can’t be moved',
  moveIntoItself: ({ name }) => `“${name}” can’t be moved into itself`,
  moveAcrossDisks: ({ name }) => `“${name}” can’t be moved to another disk`,
  moveDenied: ({ name }) => `You don’t have permission to move “${name}”`,
  moveFailed: ({ name, cause }) => `Couldn’t move “${name}”: ${cause}`,
  trashNotRecyclable: 'It doesn’t fit in the trash or this drive has none: it wasn’t deleted',
  trashInUse: 'Another program is using it: it wasn’t deleted',
  trashDenied: 'You don’t have permission to delete it',
  trashFailed: ({ cause }) => `Couldn’t use the trash: ${cause}`,
  notTrashed: 'Couldn’t move it to the trash',
  noContainingFolder: 'It has no containing folder',
  openFolderFailed: ({ cause }) => `Couldn’t open the folder: ${cause}`,
  readFileFailed: ({ cause }) => `Couldn’t read the file: ${cause}`,
  saveDenied: 'You don’t have permission to save the file',
  diskReadOnly: 'The disk is read-only',
  diskFull: 'There’s no space left on the disk',
  saveFailed: ({ cause }) => `Couldn’t save the file: ${cause}`,
  previewFailed: 'Couldn’t prepare the preview',
  noFonts: 'No fonts were found on the system.',
  searchFailed: ({ cause }) => `The search failed: ${cause}`,

  dataFolderMissing: ({ cause }) => `The data folder wasn’t found: ${cause}`,
  readDataFailed: ({ cause }) => `Couldn’t read the data: ${cause}`,
  writeDataFailed: ({ cause }) => `Couldn’t save the data: ${cause}`,
  setAsideDataFailed: ({ cause }) => `Couldn’t set the damaged data aside: ${cause}`,
  checkDataFolderFailed: ({ cause }) => `Couldn’t check the data folder: ${cause}`,
  copyDataFailed: ({ cause }) => `Couldn’t copy the data: ${cause}`,
  dataUnreadable: 'Couldn’t read the data',
  readDraftsFailed: ({ cause }) => `Couldn’t read the unsaved text: ${cause}`,
  writeDraftFailed: ({ cause }) => `Couldn’t keep the unsaved text: ${cause}`,
  deleteDraftFailed: ({ cause }) => `Couldn’t delete the unsaved text: ${cause}`,

  programMissing: ({ program }) => `${program} wasn’t found${nodeHelp(program)}`,
  programNotFound: ({ program }) => `${program} wasn’t found${nodeHelp(program)}.`,
  programFailed: ({ program, cause }) => `${program} failed: ${cause}`,
  programsNotFound: ({ programs }) => `Couldn’t find “${programs.join('” or “')}” in the PATH.`,
  argumentNotSafe: ({ argument }) =>
    `“${argument}” can’t be passed safely to a .cmd: double quotes and line breaks aren’t allowed.`,
  argumentsTooLong: 'The arguments are too long for a .cmd.',
  programNotOpened: ({ program, cause }) => `Couldn’t open ${program}: ${cause}`,

  gitRunFailed: ({ cause }) => `Couldn’t run git: ${cause}`,
  changesUnreadable: 'git couldn’t read the changes',
  changesFailed: ({ cause }) => `git couldn’t read the changes: ${cause}`,
  diffFailed: ({ cause }) => `git couldn’t read the diff: ${cause}`,
  notARepository: 'This folder isn’t a git repository',
  fileOutsideProject: 'The file is outside the project',

  repositoryWithoutCommits: 'The repository doesn’t have any commits yet',
  branchNameInvalid: 'The branch name isn’t valid',
  branchExists: ({ branch }) => `The branch “${branch}” already exists`,
  branchInUse: ({ branch, path }) => `The branch “${branch}” is already open in another worktree: ${path}`,
  branchGone: ({ branch }) => `The branch “${branch}” no longer exists`,
  folderExists: ({ path }) => `The folder already exists: ${path}`,
  worktreeFailed: ({ cause }) => `Couldn’t create the worktree: ${cause}`,
  notAWorktree: 'That folder is not a worktree of this repository. Nothing was deleted.',
  worktreeLocked: ({ reason }) =>
    reason ? `The worktree is locked in Git: ${reason}` : 'The worktree is locked in Git.',
  worktreeHoldsRepository: ({ path }) =>
    `The worktree holds another folder of the repository and is not deleted: ${path}`,
  worktreeNotRemoved: ({ cause }) => `Couldn’t delete the worktree: ${cause}`,

  githubOffline: 'Can’t connect to GitHub. Check your connection.',
  githubTimedOut: 'GitHub didn’t respond in time.',
  githubRateLimited: 'You’ve hit GitHub’s request limit. Try again later.',
  githubUnavailable: 'GitHub isn’t available right now. Try again later.',
  githubError: ({ detail }) => `GitHub replied with an error: ${detail}`,
  githubNoSession: 'There’s no GitHub session signed in to gh.',
  githubNoScope: 'Your gh session is missing the “project” permission.',
  ghOutdated: 'Your version of gh is old. Update it to see issues.',
  ghUnreadable: 'gh gave an answer that can’t be understood.',
  ghRunFailed: ({ cause }) => `Couldn’t run gh: ${cause}`,
  repositoryNoAccess: ({ repository }) =>
    `Can’t open ${repository}: it doesn’t exist or your account has no access.`,
  issuesDisabled: ({ repository }) => `${repository} has issues turned off.`,
  boardNameMissing: 'The board needs a name.',
  boardLinkNotAllowed: 'Your account doesn’t have permission to link it.',
  boardGone: 'The board or its column no longer exists.',
  labelNotCreated: ({ label }) => `Couldn’t create the “${label}” label.`,
  issueTitleLength: ({ max }) => `The title must be between 1 and ${max} characters long.`,
  issueGone: ({ number }) => `Issue #${number} no longer exists.`,
  issueClosed: ({ number }) => `Issue #${number} is already closed.`,
  issueNotAssigned: ({ number, cause }) =>
    `Issue #${number} moved to “In progress”, but it couldn’t be assigned to you. ${cause}`,
  issueNotClosed: ({ number, cause }) => `Issue #${number} moved to “Done”, but it couldn’t be closed. ${cause}`,

  hooksFailed: ({ cause }) => `Couldn’t set up the hooks: ${cause}`,
  agentAlertsNotRemoved: ({ agent, cause }) => `Couldn’t remove the alerts for “${agent}”: ${cause}`,
  alertServerClosed: 'the alert server is closed',
  unexpectedFormat: 'the file isn’t in the expected format',
  unknownTerminal: 'There’s no telling which terminal to write to',
  terminalWriteFailed: ({ cause }) => `Couldn’t write to the terminal: ${cause}`,
  terminalTooMuchText: 'The terminal can’t take that much text at once',
  processNotEnded: 'The process hasn’t ended',
  folderInUse: ({ programs }) =>
    programs.length
      ? `The folder is still in use: ${programs.join(', ')}. Close it and try again.`
      : 'Another program is still using the folder. Close it and try again.',
  workingFolderInvalid: ({ path }) => `The working folder doesn’t exist or isn’t a full path: ${path}`,

  downloadOffline: 'Couldn’t download: check your internet connection.',
  downloadMismatch: 'The download doesn’t match the expected one.',
  installDiskFull: 'There’s no space left on the disk.',
  installFailed: ({ cause }) => `Couldn’t install: ${cause}`,
  uninstallFailed: ({ cause }) => `Couldn’t uninstall: ${cause}`,
  alreadyInstalling: 'Already installing',
  packageInUse: 'the package is in use by another program. Close it and try again.',
  languageNotInstallable: 'That language can’t be installed yet',

  serverGone: 'The language server is no longer running',
  startFailed: ({ cause }) => `Couldn’t start: ${cause}`,
  prepareFailed: ({ cause }) => `Couldn’t prepare: ${cause}`,
  typescriptServerMissing: 'The TypeScript server isn’t installed',
  angularServerMissing: 'The Angular server isn’t installed',
  javaMissing: ({ minimum }) =>
    `Java ${minimum} or later is needed to see Java errors: ${javaHelp(minimum)}`,
  javaTooOld: ({ version, minimum }) =>
    `You have Java ${version} and Java ${minimum} or later is needed: ${javaHelp(minimum)}`,
  javaDataKept: ({ cause }) => `Couldn’t delete the project’s Java data: ${cause}`,
  javaPackageMissing: 'The Java package isn’t installed',
  javaDependenciesOffline: 'there’s no internet connection to download its dependencies.',

  checkNotAllowed: 'Checking errors isn’t allowed in this project',
  checkFailed: ({ cause }) => `The check failed: ${cause}`,
  noTypescript: 'TypeScript isn’t installed in this project',
  noAngular: 'Angular isn’t installed in this project',
  typeConfigGone: 'The TypeScript configuration is no longer in the project',
  typescriptRunFailed: ({ cause }) => `Couldn’t run TypeScript: ${cause}`,
  typescriptFailed: ({ cause }) => `TypeScript failed: ${cause}`,
  angularRunFailed: ({ cause }) => `Couldn’t run Angular: ${cause}`,
  angularFailed: ({ cause }) => `Angular failed: ${cause}`,
  webCheckFailed: ({ cause }) => `Couldn’t check the styles and HTML: ${cause}`,
  webCheckCrashed: ({ cause }) => `The styles and HTML check failed: ${cause}`,

  updateCheckFailed: ({ cause }) => `Couldn’t check for updates: ${cause}`,
  updateDownloadFailed: ({ cause }) => `Couldn’t download the update: ${cause}`,
  updateInstallFailed: ({ cause }) => `Couldn’t install the update: ${cause}`,
  updateUntrusted: 'The update’s signature isn’t valid',
  updateNotAllowed: 'This copy of Nitu doesn’t update itself',
  updateNotFound: 'There is no update ready',

  clipboardFailed: ({ cause }) => `Could not read the clipboard: ${cause}`,

  spellingUnavailable: ({ cause }) => `Couldn’t check the spelling: ${cause}`,
};
