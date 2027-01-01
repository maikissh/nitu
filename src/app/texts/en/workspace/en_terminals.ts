import { systemFor } from '../../../data/values/system/system';
import type { terminals as base } from '../../es/workspace/es_terminals';

const mac = systemFor(navigator.userAgent) === 'macos';

export const terminals: typeof base = {
  linkHint: (url: string) => `${mac ? '⌘' : 'Ctrl +'} click to open ${url}`,
  openFailed: (reason: string) => `Couldn’t open the terminal. ${reason}`,
  agentOpenFailed: (name: string, reason: string) => `Couldn’t open ${name}. ${reason}`,
  newTab: {
    powerShell: 'PowerShell',
    commandPrompt: 'CMD',
    actions: 'Actions',
    markdownFile: 'New Markdown file',
    agentSettings: 'Agent settings',
    untitled: (number: number) => (number === 1 ? 'untitled.md' : `untitled-${number}.md`),
  },
  quickCommands: {
    title: 'Quick commands',
    failed: 'Couldn’t do that',
    edit: 'Edit',
    remove: 'Delete',
    duplicateNamed: (name: string) => `Duplicate ${name}`,
    editNamed: (name: string) => `Edit ${name}`,
    removeNamed: (name: string) => `Delete ${name}`,
    add: 'Add command…',
    copy: (label: string) => `${label} (copy)`,
    addTitle: 'Add quick command',
    editTitle: 'Edit quick command',
    help: 'The tab bar always runs this command in a new terminal.',
    label: 'Label',
    labelExample: 'Start the dev server',
    command: 'Command',
    addEnter: 'Add Enter',
    runAtOnce: 'Run right away',
    allProjects: 'All projects',
    scope: 'Projects that show it',
    onlyIn: (project: string) => `Only ${project}`,
    notSaved: 'Couldn’t save.',
  },
  usage: {
    title: 'Usage',
    used: 'Used',
    remaining: 'Remaining',
    summary: 'Claude, 5 hours:',
    fiveHours: '5 hours',
    week: 'Week',
    restarted: 'Reset',
    restartsIn: (time: string) => `Resets in ${time}`,
    empty: 'It shows up when Claude replies in Nitu.',
    modes: 'Show',
    justNow: 'Updated just now',
    ago: (time: string) => `Updated ${time} ago`,
  },
  status: { working: 'Working', failed: 'It has failed' },
  sending: {
    theAgent: 'The agent',
    noAgent: 'No agent is open in this project.',
    question: (name: string) =>
      `${name} has a question or a permission open, so nothing was pasted. Answer it and send again.`,
    notShown: (name: string) => `Couldn’t show the ${name} tab, so nothing was pasted.`,
    closed: (name: string) => `${name} was closed, so nothing was pasted.`,
    notReady: (name: string) =>
      `${name} isn’t ready, so nothing was pasted. Send it again once it has started.`,
    gone: (name: string) => `${name} is no longer open, so the text wasn’t pasted.`,
    stillAsking: (name: string) =>
      `${name} has a question or a permission open, so the text wasn’t pasted.`,
    stillNotReady: (name: string) => `${name} isn’t ready, so the text wasn’t pasted.`,
    notCopied: 'Couldn’t copy the text.',
  },
  message: {
    removedLines: (count: number, range: string) =>
      `${count === 1 ? 'removed line' : 'removed lines'} ${range}`,
  },
};
