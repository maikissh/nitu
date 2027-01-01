#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const windows = process.platform === 'win32';
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const tool = (before, after, tool_name = 'Bash') => [
  { hook_event_name: before, tool_name },
  { hook_event_name: after, tool_name },
];
const event = (hook_event_name, extra = {}) => ({ hook_event_name, ...extra });
const notification = (notification_type) => event('Notification', { notification_type });
const subagent = event('PreToolUse', { tool_name: 'Bash', agent_id: 'sub' });
const after = (args, option) => {
  const index = args.indexOf(option);
  return index === -1 ? undefined : args[index + 1];
};

const grokTool = (hook_event_name, toolName) => event(hook_event_name, { toolName });
const antigravity = (name, toolName, extra = {}) => [
  name,
  { ...(toolName ? { toolCall: { name: toolName } } : {}), ...extra },
];

const AGENTS = {
  cursor: {
    conversation: (args) => after(args, '--resume'),
    connect: folder(() => join(homedir(), '.cursor', 'hooks.json'), 'conversation_id'),
    steps: {
      message: [event('beforeSubmitPrompt', { prompt: 'hola' })],
      tool: [event('postToolUse', { tool_name: 'Shell' })],
      end: [event('stop', { status: 'completed' })],
      failure: [event('stop', { status: 'error' })],
      interrupt: [event('stop', { status: 'aborted' })],
    },
  },
  grok: {
    conversation: (args) => after(args, '--resume'),
    connect: grok,
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: [grokTool('PreToolUse', 'run_terminal_command'), grokTool('PostToolUse')],
      permission: [event('Notification', { notificationType: 'permission_prompt' })],
      question: [grokTool('PreToolUse', 'ask_user_question')],
      end: [event('Stop')],
      failure: [event('StopFailure')],
      interrupt: [event('StopCancelled', { reason: 'user_interrupt' })],
      subagent: [event('PostToolUse', { subagentType: 'explore' })],
      close: [event('Stop', { reason: 'shutdown' })],
    },
  },
  antigravity: {
    conversation: (args) => after(args, '--conversation'),
    connect: antigravityHooks,
    steps: {
      message: [antigravity('PreInvocation')],
      tool: [antigravity('PreToolUse', 'run_command'), antigravity('PostToolUse', 'run_command')],
      permission: [['progress', 4]],
      answer: [['progress', 0]],
      question: [antigravity('PreToolUse', 'ask_question')],
      end: [antigravity('Stop', null, { terminationReason: 'NO_TOOL_CALL' })],
      failure: [antigravity('Stop', null, { terminationReason: 'ERROR' })],
      interrupt: [antigravity('Stop', null, { terminationReason: 'USER_CANCELED' })],
      subagent: [antigravity('PreInvocation', null, { rootConversationId: 'root' })],
    },
  },
  kimi: {
    conversation: (args) => after(args, '--session'),
    connect: kimi,
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: tool('PreToolUse', 'PostToolUse'),
      permission: [event('PermissionRequest', { tool_name: 'Bash' })],
      answer: [event('PermissionResult', { tool_name: 'Bash' })],
      question: [event('PreToolUse', { tool_name: 'AskUserQuestion' })],
      end: [event('Stop')],
      failure: [event('StopFailure')],
      interrupt: [event('Interrupt')],
      subagent: [event('PreToolUse', { tool_name: 'Bash', agent_id: 'sub' })],
    },
  },
  muse: {
    conversation: (args) => after(args, 'resume'),
    connect: muse,
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: tool('PreToolUse', 'PostToolUse'),
      permission: [
        event('PermissionRequest', { tool_name: 'bash' }),
        notification('permission_prompt'),
      ],
      question: [notification('question_prompt')],
      answer: [event('PostToolBatch')],
      end: [event('Stop')],
      failure: [event('StopFailure')],
      clear: [event('SessionEnd', { reason: 'clear' })],
      subagent: [event('PreToolUse', { tool_name: 'bash', turn_id: 'sub', session_id: 'sub' })],
    },
  },
  zcode: {
    conversation: (args) => after(args, '--resume'),
    connect: zcode,
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: tool('PreToolUse', 'PostToolUse'),
      permission: [event('PermissionRequest', { tool_name: 'Bash' })],
      question: [event('PreToolUse', { tool_name: 'AskUserQuestion' })],
      end: [event('Stop')],
      failure: [],
      interrupt: [event('PostToolUseFailure', { is_interrupt: true })],
    },
  },
  dsh: {
    conversation: (args) => after(args, '--resume'),
    connect: dsh,
    steps: {
      message: [['session/event', { type: 'turn/start', data: { turn: 1 } }]],
      permission: [['agent/paused', { id: 'wait' }]],
      question: [['agent/paused', { id: 'ask' }]],
      answer: [['agent/resumed', { id: 'wait' }], ['agent/resumed', { id: 'ask' }]],
      end: [['session/event', { type: 'turn/end', data: { reason: { kind: 'completed' } } }]],
      failure: [['session/event', { type: 'turn/end', data: { reason: { kind: 'error' } } }]],
      interrupt: [['session/event', { type: 'turn/end', data: { reason: { kind: 'aborted' } } }]],
      subagent: [
        ['session/event', { type: 'turn/start', data: { turn: 1 } }, 'subagent'],
        ['agent/paused', { id: 'sub' }, 'subagent'],
      ],
    },
  },
  codex: {
    conversation: (args) => after(args, 'resume'),
    connect: codex,
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: tool('PreToolUse', 'PostToolUse'),
      permission: [event('PermissionRequest', { tool_name: 'Bash' })],
      end: [event('Stop')],
      failure: [],
      interrupt: [event('Interrupt')],
      subagent: [subagent],
    },
  },
  gemini: {
    conversation: (args) => after(args, '--resume'),
    connect: settings('GEMINI_CLI_SYSTEM_SETTINGS_PATH', () =>
      join(process.env.GEMINI_CLI_HOME ?? homedir(), '.gemini', 'settings.json'),
    ),
    steps: {
      message: [event('BeforeAgent', { prompt: 'hola' })],
      tool: tool('BeforeTool', 'AfterTool', 'run_shell_command'),
      permission: [notification('ToolPermission')],
      question: [event('BeforeTool', { tool_name: 'ask_user' })],
      end: [event('AfterAgent')],
      clear: [event('SessionEnd', { reason: 'clear' })],
    },
  },
  qwen: {
    conversation: (args) => after(args, '--resume'),
    connect: settings('QWEN_CODE_SYSTEM_SETTINGS_PATH', () =>
      join(process.env.QWEN_HOME ?? join(homedir(), '.qwen'), 'settings.json'),
    ),
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: tool('PreToolUse', 'PostToolUse'),
      permission: [event('PermissionRequest', { tool_name: 'Bash' })],
      question: [event('PreToolUse', { tool_name: 'ask_user_question' })],
      end: [event('Stop')],
      failure: [event('StopFailure')],
      interrupt: [event('PostToolUseFailure', { is_interrupt: true })],
      subagent: [subagent],
      clear: [event('SessionEnd', { reason: 'clear' })],
    },
  },
  copilot: {
    conversation: (args) =>
      args.map((arg) => /^--(?:resume|session-id)=(.+)$/.exec(arg)?.[1]).find(Boolean),
    connect: copilot,
    steps: {
      message: [event('UserPromptSubmit', { prompt: 'hola' })],
      tool: tool('PreToolUse', 'PostToolUse'),
      permission: [notification('permission_prompt')],
      question: [notification('elicitation_dialog')],
      idle: [notification('agent_idle')],
      end: [event('Stop')],
      failure: [event('ErrorOccurred', { recoverable: false })],
      subagent: [subagent],
    },
  },
  pi: {
    conversation: (args) => after(args, '--session'),
    connect: pi,
    steps: {
      message: [['before_agent_start'], ['agent_start']],
      tool: [['tool_call'], ['tool_execution_end']],
      permission: [['ui_prompt_start']],
      answer: [['ui_prompt_end']],
      end: [['agent_end', { messages: [] }], ['agent_settled', { aborted: false }]],
      failure: [
        ['agent_end', { messages: [{ role: 'assistant', stopReason: 'error' }] }],
        ['agent_settled', { aborted: false }],
      ],
      interrupt: [['agent_settled', { aborted: true }]],
      clear: [['session_start', { reason: 'new' }]],
    },
  },
  opencode2: {
    conversation: (args) => after(args, '--session'),
    connect: opencode2,
    steps: {
      message: [['session.execution.started']],
      permission: [['permission.asked']],
      question: [['form.created']],
      answer: [['permission.replied']],
      end: [['session.execution.succeeded']],
      failure: [['session.execution.failed']],
      interrupt: [['session.execution.interrupted']],
      subagent: [
        ['session.created', { sessionID: 'ses_sub', parentID: 'ses_main' }],
        ['session.execution.succeeded', { sessionID: 'ses_sub' }],
      ],
    },
  },
};

const name = basename(process.argv[1], '.mjs');
const chosen = process.env.NITU_SIMULATOR_AGENT ?? (name in AGENTS ? name : 'codex');
const agent = AGENTS[chosen];
const args = process.argv.slice(2);
const conversation =
  agent.conversation(args) ??
  (chosen === 'pi' ? join(tmpdir(), `simulator-${randomUUID()}.jsonl`) : randomUUID());

if (process.env.NITU_SIMULATOR_LOG) {
  appendFileSync(process.env.NITU_SIMULATOR_LOG, `${JSON.stringify({ args })}\n`);
}

function inCmd(command, style) {
  if (style === 'node') {
    return ['/d', '/s', '/c', `"${command}"`];
  }
  const escaped = command.includes('--nitu-hook') ? command.replaceAll('"', '\\"') : command;
  return ['/c', `"${escaped}"`];
}

function shell(command, input, login, reply = '', env = process.env, cmd = '') {
  const program = windows
    ? cmd
      ? (process.env.COMSPEC ?? 'cmd.exe')
      : 'powershell.exe'
    : login
      ? (process.env.SHELL ?? '/bin/sh')
      : '/bin/sh';
  const args = windows
    ? cmd
      ? inCmd(command, cmd)
      : ['-NoProfile', '-Command', command]
    : [login ? '-lc' : '-c', command];
  const { status, stdout } = spawnSync(program, args, {
    input: JSON.stringify(input),
    timeout: windows ? 60000 : 5000,
    env,
    windowsVerbatimArguments: windows && Boolean(cmd),
  });
  if (status !== 0 || stdout.toString().trim() !== reply) {
    fail(input.hook_event_name, status);
  }
}

function fail(name, status) {
  process.stderr.write(`El aviso ${name} ha fallado (${status}).\n`);
  process.exitCode = 1;
}

function codex(args) {
  const field = windows ? 'commandWindows' : 'command';
  const definition = new RegExp(`^hooks\\.(\\w+)=.*[{,]${field}='([^']*)'`);
  const commands = new Map(
    args.flatMap((arg) => (definition.exec(arg) ? [definition.exec(arg).slice(1)] : [])),
  );
  return (event) => {
    const command = commands.get(event.hook_event_name);
    if (command) {
      shell(command, { session_id: conversation, ...event }, true);
    }
  };
}

function fileOf(path) {
  return existsSync(path) ? json(path) : {};
}

function cleared() {
  const kept = ['HOME', 'PATH', 'TERM', 'USER', 'SHELL', 'LANG', 'TMPDIR'];
  if (windows) {
    kept.push('SYSTEMROOT', 'SYSTEMDRIVE', 'WINDIR', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP');
    kept.push('USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA');
    kept.push('PSMODULEPATH', 'PSMODULEANALYSISCACHEPATH');
  }
  const named = (name) => (windows ? name.toUpperCase() : name);
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => kept.includes(named(name)) || name.startsWith('MUSE_'),
    ),
  );
}

function muse() {
  const home = process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config');
  const hooks = fileOf(join(home, 'muse', 'settings.json')).hooks ?? {};
  const env = cleared();
  return (event) => {
    for (const hook of (hooks[event.hook_event_name] ?? []).flatMap((group) => group.hooks)) {
      shell(hook.command, { session_id: conversation, ...event }, false, '', env);
    }
  };
}

function zcode() {
  const config = fileOf(join(homedir(), '.zcode', 'cli', 'config.json')).hooks ?? {};
  const events = config.enabled ? (config.events ?? {}) : {};
  return (event) => {
    for (const hook of (events[event.hook_event_name] ?? []).flatMap((group) => group.hooks)) {
      shell(hook.command, { session_id: conversation, ...event }, false, '', process.env, 'node');
    }
  };
}

async function dsh(args) {
  const patch = after(args, '--patch');
  const handlers = new Map();
  if (patch) {
    for (const row of json(patch).flatMap((entry) => entry.insert ?? [])) {
      const plugin = await import(pathToFileURL(join(dirname(patch), row.name)));
      plugin.apply({ on: (name, handler) => handlers.set(name, handler) });
    }
  }
  return ([name, data, origin]) => {
    const session = {
      header: { id: origin ? `${conversation}-${origin}` : conversation, origin },
    };
    if (name === 'session/event') {
      handlers.get(name)?.(session, data);
    } else {
      handlers.get(name)?.({ agent: { session }, ...data });
    }
  };
}

function folder(path, conversationField) {
  return () => {
    const hooks = fileOf(path()).hooks ?? {};
    return (event) => {
      const reply = event.hook_event_name === 'beforeSubmitPrompt' ? '{"continue":true}' : '{}';
      for (const hook of hooks[event.hook_event_name] ?? []) {
        shell(hook.command, { [conversationField]: conversation, ...event }, false, reply);
      }
    };
  };
}

function grok() {
  const home = process.env.GROK_HOME ?? join(homedir(), '.grok');
  const own = fileOf(join(home, 'hooks', 'nitu.json')).hooks ?? {};
  const cursor = fileOf(join(homedir(), '.cursor', 'hooks.json')).hooks ?? {};
  const names = { UserPromptSubmit: 'beforeSubmitPrompt', PostToolUse: 'postToolUse', Stop: 'stop' };
  return (event) => {
    const input = { sessionId: conversation, ...event };
    for (const hook of (own[event.hook_event_name] ?? []).flatMap((group) => group.hooks)) {
      const unset = [...hook.command.matchAll(/\$\{?([A-Za-z_]\w*)/g)].some(
        ([, name]) => !(name in process.env),
      );
      if (windows && unset) {
        fail(input.hook_event_name, 'variable sin definir');
      } else {
        shell(hook.command, input, false);
      }
    }
    for (const hook of cursor[names[event.hook_event_name]] ?? []) {
      const reply = event.hook_event_name === 'UserPromptSubmit' ? '{"continue":true}' : '{}';
      shell(hook.command, input, false, reply);
    }
  };
}

function antigravityHooks() {
  const hooks = Object.values(fileOf(join(homedir(), '.gemini', 'config', 'hooks.json')));
  return ([name, data]) => {
    if (name === 'progress') {
      process.stdout.write(`\x1b]9;4;${data};0\x07`);
      return;
    }
    const input = {
      hookEventName: name,
      conversationId: conversation,
      rootConversationId: conversation,
      ...data,
    };
    const reply = name === 'Stop' ? '{"decision":"stop"}' : '{}';
    for (const entry of hooks.flatMap((hook) => hook[name] ?? [])) {
      const matches = [undefined, '*', data.toolCall?.name].includes(entry.matcher);
      for (const hook of matches ? (entry.hooks ?? [entry]) : []) {
        shell(hook.command, input, false, reply, process.env, 'go');
      }
    }
  };
}

function kimi() {
  const home = process.env.KIMI_CODE_HOME ?? join(homedir(), '.kimi-code');
  const path = join(home, 'config.toml');
  const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const table = /^\[\[hooks\]\]\nevent = "(\w+)"\ncommand = (".*")$/gm;
  const hooks = [...text.matchAll(table)].map(([, name, command]) => [name, JSON.parse(command)]);
  return (event) => {
    for (const [name, command] of hooks) {
      if (name === event.hook_event_name) {
        const input = { session_id: conversation, agent_id: 'main', ...event };
        shell(command, input, false, '', process.env, 'node');
      }
    }
  };
}

function settings(variable, own) {
  return () => {
    const file = process.env[variable];
    const path = file && existsSync(file) ? file : own();
    const hooks = existsSync(path) ? (json(path).hooks ?? {}) : {};
    return async (event) => {
      const input = { session_id: conversation, ...event };
      for (const hook of (hooks[event.hook_event_name] ?? []).flatMap((group) => group.hooks)) {
        if (hook.type === 'http') {
          const answer = await fetch(hook.url, {
            method: 'POST',
            headers: hook.headers,
            body: JSON.stringify(input),
          });
          if (!answer.ok) {
            fail(event.hook_event_name, answer.status);
          }
        } else {
          shell(hook.command, input, false);
        }
      }
    };
  };
}

function copilot(args) {
  const folder = args.find((arg) => arg.startsWith('--plugin-dir='))?.slice(13);
  const hooks = folder ? json(join(folder, json(join(folder, 'plugin.json')).hooks)).hooks : {};
  return (event) => {
    for (const hook of hooks[event.hook_event_name] ?? []) {
      shell(windows ? hook.powershell : hook.bash, { session_id: conversation, ...event }, false);
    }
  };
}

async function pi(args) {
  const extension = after(args, '--extension');
  const handlers = new Map();
  if (extension) {
    const { default: load } = await import(pathToFileURL(extension));
    load({ on: (name, handler) => handlers.set(name, handler) });
  }
  const context = { sessionManager: { getSessionFile: () => conversation }, isIdle: () => false };
  handlers.get('session_start')?.({ reason: 'startup' }, context);
  return ([name, data = {}]) => {
    if (name === 'before_agent_start') {
      writeFileSync(conversation, '', { flag: 'a' });
    }
    handlers.get(name)?.({ type: name, ...data }, context);
  };
}

async function opencode2() {
  const folder = JSON.parse(process.env.OPENCODE_CONFIG_CONTENT ?? '{}').plugins?.at(-1);
  const waiting = [];
  const queued = [];
  const push = (value) => (waiting.length ? waiting.shift()(value) : queued.push(value));
  const next = () =>
    queued.length
      ? Promise.resolve(queued.shift())
      : new Promise((resolve) => waiting.push(resolve));
  if (folder) {
    const { default: plugin } = await import(pathToFileURL(join(folder, 'index.js')));
    await plugin.setup({
      session: { get: async () => ({}) },
      event: {
        subscribe: async function* () {
          for (let value = await next(); value; value = await next()) {
            yield value;
          }
        },
      },
    });
  }
  const send = ([type, data = {}]) => push({ type, data: { sessionID: conversation, ...data } });
  send.close = () => push(null);
  return send;
}

const send = await agent.connect(args);
const run = async (step) => {
  for (const event of agent.steps[step] ?? []) {
    await send(event);
  }
};

const scripted = process.env.NITU_SIMULATOR_STEPS;
if (scripted) {
  for (const step of scripted.split(',')) {
    await run(step);
  }
  send.close?.();
} else {
  const steps = Object.keys(agent.steps);
  process.stdout.write(
    `Simulador de ${chosen}. Conversación ${conversation}\nPasos: ${steps.join(', ')}, exit\n> `,
  );
  const lines = createInterface({ input: process.stdin });
  for await (const line of lines) {
    if (line.trim() === 'exit') {
      break;
    }
    await run(line.trim());
    process.stdout.write('> ');
  }
  send.close?.();
}
