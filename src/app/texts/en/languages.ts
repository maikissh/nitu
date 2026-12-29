import type { languages as base } from '../es/languages';

export const languages: typeof base = {
  groups: { language: 'Languages', framework: 'Frameworks' },
  needs: (name: string, required: string) => `${name} needs ${required}.`,
  activateToo: (dependency: string) => `${dependency} Turn it on too?`,
  removeBoth: (dependency: string) => `${dependency} Remove both?`,
  uninstallBoth: (dependency: string) => `${dependency} Uninstall both?`,
  activate: 'Turn on',
  askPerProject: 'Ask for each project',
  askPerProjectHelp: 'Checking for errors runs code from each folder.',
  size: 'Nitu takes up more space with every language you install.',
  statuses: {
    missing: 'Not installed',
    installing: 'Installing…',
    installed: 'Installed',
  },
  install: 'Install',
  retry: 'Retry',
  update: 'Update',
  uninstall: 'Uninstall',
  installNamed: (name: string) => `Install ${name}`,
  retryNamed: (name: string) => `Retry ${name}`,
  updateNamed: (name: string) => `Update ${name}`,
  uninstallNamed: (name: string) => `Uninstall ${name}`,
  cancelInstallOf: (name: string) => `Cancel the ${name} installation`,
  installFailed: (name: string, detail: string) => `Couldn’t install ${name}. ${detail}`,
};
