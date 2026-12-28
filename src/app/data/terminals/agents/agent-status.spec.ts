import {
  AgentActivity,
  ClaudeHookReport,
  NO_ACTIVITY,
  activityAfterClaudeHook,
  activityAfterClaudeReport,
  AgentStatus,
  activityAfterCodexHook,
  activityAfterSharedHook,
  activityAfterGeminiHook,
  activityAfterEscape,
  activityAfterCopilotHook,
  activityAfterInterrupt,
  activityAfterOpenCodeReport,
  mostUrgentStatus,
  activityAfterAntigravityHook,
  activityAfterAntigravityProgress,
  activityAfterCursorHook,
  activityAfterGrokHook,
  activityAfterMuseHook,
} from './agent-status';

const activity = (status: AgentActivity['status'], blocked = false): AgentActivity => ({
  ...NO_ACTIVITY,
  status,
  blocked,
});

const hook = (name: string, extra: Partial<ClaudeHookReport> = {}): ClaudeHookReport => ({
  name,
  tool: null,
  interrupted: false,
  background: false,
  ...extra,
});

describe('activityAfterClaudeHook', () => {
  const statusAfter = (report: ClaudeHookReport) =>
    activityAfterClaudeHook(activity('working'), report).status;

  it('says what each hook means', () => {
    expect(statusAfter(hook('PreToolUse', { tool: 'Bash' }))).toBe('working');
    expect(statusAfter(hook('PreToolUse', { tool: 'AskUserQuestion' }))).toBe('asking');
    expect(statusAfter(hook('PreToolUse', { tool: 'ExitPlanMode' }))).toBe('asking');
    expect(statusAfter(hook('PermissionRequest'))).toBe('asking');
    expect(statusAfter(hook('Elicitation'))).toBe('asking');
    expect(statusAfter(hook('Stop'))).toBe('done');
    expect(statusAfter(hook('StopFailure'))).toBe('failed');
    expect(statusAfter(hook('SessionEnd'))).toBeNull();
    expect(statusAfter(hook('Interrupt'))).toBeNull();
    expect(statusAfter(hook('PostToolUseFailure', { interrupted: true }))).toBeNull();
    expect(statusAfter(hook('PostToolUseFailure'))).toBe('working');
  });

  it('keeps working while a subagent is still running', () => {
    expect(statusAfter(hook('Stop', { background: true }))).toBe('working');
  });

  it('ignores unknown hooks', () => {
    const before = activity('done');

    expect(activityAfterClaudeHook(before, hook('Notification'))).toBe(before);
  });

  it('does not leave a question because of another hook while blocked', () => {
    const before = activity('asking', true);

    expect(activityAfterClaudeHook(before, hook('PostToolUse'))).toBe(before);
    expect(activityAfterClaudeHook(before, hook('Stop')).status).toBe('done');
  });
});

describe('activityAfterClaudeReport', () => {
  it('does not keep the question after a permission is rejected with Esc', () => {
    let current = activityAfterClaudeReport(activity('working'), { state: 'blocked' });
    current = activityAfterClaudeHook(current, hook('PermissionRequest'));
    current = activityAfterClaudeReport(current, { state: 'idle' });
    current = activityAfterClaudeHook(current, hook('Interrupt'));

    expect(current).toEqual(NO_ACTIVITY);
  });

  it('blocks and goes back to work when the permission is granted', () => {
    const blocked = activityAfterClaudeReport(activity('asking'), { state: 'blocked' });

    expect(blocked).toEqual(activity('asking', true));
    expect(activityAfterClaudeReport(blocked, { state: 'working' })).toEqual(activity('working'));
  });

  it('stops working when it goes idle but keeps a finished turn', () => {
    expect(activityAfterClaudeReport(activity('working'), { state: 'idle' }).status).toBeNull();
    expect(activityAfterClaudeReport(activity('done'), { state: 'idle' }).status).toBe('done');
  });

  it('ignores the reports of a subagent', () => {
    const before = activity('working');

    expect(activityAfterClaudeReport(before, { state: 'blocked', id: 'sub' })).toBe(before);
  });
});

describe('activityAfterOpenCodeReport', () => {
  it('goes from working to asking and to done', () => {
    const working = activityAfterOpenCodeReport(NO_ACTIVITY, { state: 'working' }, 0);
    const asking = activityAfterOpenCodeReport(working, { state: 'blocked' }, 0);

    expect(asking.status).toBe('asking');
    for (const state of ['idle', 'done'] as const) {
      expect(activityAfterOpenCodeReport(working, { state }, 0).status).toBe('done');
    }
    const failed = activityAfterOpenCodeReport(working, { state: 'error' }, 0);
    expect(failed.status).toBe('failed');
    expect(activityAfterOpenCodeReport(failed, { state: 'idle' }, 0).status).toBe('failed');
    expect(activityAfterOpenCodeReport(activity('done'), { state: 'idle' }, 0).status).toBe('done');
    expect(activityAfterOpenCodeReport(NO_ACTIVITY, { state: 'idle' }, 0).status).toBeNull();
    expect(activityAfterOpenCodeReport(asking, { state: 'clear' }, 0)).toEqual(NO_ACTIVITY);
  });

  it('does not call an interrupted turn done, unless the interruption was long ago', () => {
    const interrupted = activityAfterInterrupt(activity('working'), 1000);

    expect(activityAfterOpenCodeReport(interrupted, { state: 'idle' }, 5999)).toEqual(NO_ACTIVITY);
    expect(activityAfterOpenCodeReport(interrupted, { state: 'idle' }, 6000).status).toBe('done');
  });

  it('ignores the reports of each session', () => {
    const before = activity('working');

    expect(activityAfterOpenCodeReport(before, { state: 'idle', id: 'ses_1' }, 0)).toBe(before);
  });
});

describe('activityAfterInterrupt', () => {
  it('only remembers an interruption of an agent doing something', () => {
    expect(activityAfterInterrupt(NO_ACTIVITY, 5)).toBe(NO_ACTIVITY);
  });
});

describe('mostUrgentStatus', () => {
  it('puts a question first and then a finished turn', () => {
    expect(mostUrgentStatus(['working', 'done', 'asking'])).toBe('asking');
    expect(mostUrgentStatus(['working', null, 'done'])).toBe('done');
    expect(mostUrgentStatus([null])).toBeNull();
    expect(mostUrgentStatus([])).toBeNull();
  });
});

describe('activityAfterCodexHook', () => {
  const after = (name: string, subagent = false) =>
    activityAfterCodexHook(activity('working'), { name, subagent }).status;

  it('says what each hook means', () => {
    expect(after('UserPromptSubmit')).toBe('working');
    expect(after('PreToolUse')).toBe('working');
    expect(after('PostToolUse')).toBe('working');
    expect(after('PermissionRequest')).toBe('asking');
    expect(after('Stop')).toBe('done');
    expect(after('Interrupt')).toBeNull();
    expect(after('SessionStart')).toBe('working');
  });

  it('ignores the hooks of a subagent', () => {
    expect(after('Stop', true)).toBe('working');
    expect(after('PermissionRequest', true)).toBe('working');
  });
});

describe('activityAfterSharedHook', () => {
  const after = (name: string, tool: string | null = null, subagent = false) =>
    activityAfterSharedHook(activity('working'), {
      name,
      tool,
      subagent,
      interrupted: false,
      background: false,
    }).status;

  it('reads the notices of Qwen Code, Pi and OpenCode 2 like those of Claude', () => {
    expect(after('UserPromptSubmit')).toBe('working');
    expect(after('PreToolUse', 'ask_user_question')).toBe('asking');
    expect(after('PermissionRequest')).toBe('asking');
    expect(after('Stop')).toBe('done');
    expect(after('StopFailure')).toBe('failed');
    expect(after('Interrupt')).toBeNull();
  });

  it('ignores the hooks of a subagent', () => {
    expect(after('Stop', null, true)).toBe('working');
  });
});

describe('activityAfterGeminiHook', () => {
  const after = (name: string, tool: string | null = null, kind: string | null = null) =>
    activityAfterGeminiHook(activity('working'), {
      name,
      tool,
      kind,
      interrupted: false,
      background: false,
    }).status;

  it('says what each hook means', () => {
    expect(after('BeforeAgent')).toBe('working');
    expect(after('BeforeTool', 'run_shell_command')).toBe('working');
    expect(after('BeforeTool', 'ask_user')).toBe('asking');
    expect(after('AfterTool')).toBe('working');
    expect(after('Notification', null, 'ToolPermission')).toBe('asking');
    expect(after('Notification', null, 'Other')).toBe('working');
    expect(after('AfterAgent')).toBe('done');
    expect(after('SessionEnd')).toBeNull();
  });
});

describe('activityAfterCopilotHook', () => {
  const after = (
    name: string,
    changes: { kind?: string; fatal?: boolean; subagent?: boolean } = {},
    from: AgentStatus = 'working',
  ) =>
    activityAfterCopilotHook(activity(from), {
      name,
      tool: null,
      kind: null,
      fatal: false,
      subagent: false,
      interrupted: false,
      background: false,
      ...changes,
    }).status;

  it('asks only with the notifications that ask something', () => {
    expect(after('Notification', { kind: 'permission_prompt' })).toBe('asking');
    expect(after('Notification', { kind: 'elicitation_dialog' })).toBe('asking');
    expect(after('Notification', { kind: 'agent_idle' }, 'done')).toBe('done');
  });

  it('fails only with an error it cannot recover from, and stays failed', () => {
    expect(after('ErrorOccurred')).toBe('working');
    expect(after('ErrorOccurred', { fatal: true })).toBe('failed');
    expect(after('Stop', {}, 'failed')).toBe('failed');
    expect(after('Stop')).toBe('done');
  });

  it('ignores the hooks of a subagent', () => {
    expect(after('Stop', { subagent: true })).toBe('working');
  });
});

describe('activityAfterEscape', () => {
  it('leaves no state only while the agent is busy', () => {
    expect(activityAfterEscape(activity('working')).status).toBeNull();
    expect(activityAfterEscape(activity('asking')).status).toBeNull();
    expect(activityAfterEscape(activity('done')).status).toBe('done');
  });
});

describe('the agents that read their folder', () => {
  const hook = {
    name: '',
    tool: null,
    kind: null,
    status: null,
    reason: null,
    interrupted: false,
    background: false,
    subagent: false,
  };

  it('follows Cursor, which does not tell that it waits for a permission', () => {
    const after = (name: string, status: string | null = null) =>
      activityAfterCursorHook(NO_ACTIVITY, { ...hook, name, status }).status;

    expect(after('beforeSubmitPrompt')).toBe('working');
    expect(after('postToolUse')).toBe('working');
    expect(after('stop', 'completed')).toBe('done');
    expect(after('stop', 'error')).toBe('failed');
    expect(after('stop', 'aborted')).toBeNull();
    expect(after('beforeShellExecution')).toBeNull();
  });

  it('follows every state of Grok, but not its subagents', () => {
    const after = (name: string, extra: Partial<typeof hook> = {}) =>
      activityAfterGrokHook(NO_ACTIVITY, { ...hook, ...extra, name }).status;

    expect(after('UserPromptSubmit')).toBe('working');
    expect(after('Notification', { kind: 'permission_prompt' } as never)).toBe('asking');
    expect(after('Notification', { kind: 'idle_prompt' } as never)).toBeNull();
    expect(after('PreToolUse', { tool: 'ask_user_question' } as never)).toBe('asking');
    expect(after('Stop')).toBe('done');
    expect(after('StopFailure')).toBe('failed');
    expect(after('StopCancelled')).toBeNull();
    expect(after('Stop', { subagent: true })).toBeNull();
  });

  it('follows Muse, which asks in a notification and not in its subagents', () => {
    const asking = (kind: string, subagent = false) =>
      activityAfterMuseHook(NO_ACTIVITY, { ...hook, name: 'Notification', kind, subagent }).status;
    const after = (name: string, subagent = false) =>
      activityAfterMuseHook(NO_ACTIVITY, { ...hook, name, subagent }).status;

    expect(asking('permission_prompt')).toBe('asking');
    expect(asking('question_prompt')).toBe('asking');
    expect(asking('idle_prompt')).toBeNull();
    expect(asking('permission_prompt', true)).toBeNull();
    expect(after('UserPromptSubmit')).toBe('working');
    expect(after('PermissionRequest')).toBe('asking');
    expect(after('PostToolBatch')).toBe('working');
    expect(after('Stop')).toBe('done');
    expect(after('StopFailure')).toBe('failed');
    expect(after('Stop', true)).toBeNull();
  });

  it('follows Kimi until and after a permission', () => {
    const after = (name: string) => activityAfterSharedHook(NO_ACTIVITY, { ...hook, name }).status;

    expect(after('PermissionRequest')).toBe('asking');
    expect(after('PermissionResult')).toBe('working');
    expect(after('Stop')).toBe('done');
    expect(after('StopFailure')).toBe('failed');
    expect(after('Interrupt')).toBeNull();
  });

  it('follows the notices of Antigravity', () => {
    const after = (name: string, extra: Partial<typeof hook> = {}) =>
      activityAfterAntigravityHook(NO_ACTIVITY, { ...hook, ...extra, name }).status;

    expect(after('PreInvocation')).toBe('working');
    expect(after('PreToolUse', { tool: 'ask_question' } as never)).toBe('asking');
    expect(after('Stop', { reason: 'NO_TOOL_CALL' } as never)).toBe('done');
    expect(after('Stop', { reason: 'ERROR' } as never)).toBe('failed');
    expect(after('Stop', { reason: 'USER_CANCELED' } as never)).toBeNull();
    expect(after('Stop', { subagent: true })).toBeNull();
  });

  it('asks while Antigravity shows its warning and goes back to what it was doing', () => {
    const working = activityAfterAntigravityHook(NO_ACTIVITY, { ...hook, name: 'PreInvocation' });
    const asking = activityAfterAntigravityProgress(working, 4);

    expect(asking.status).toBe('asking');
    expect(activityAfterAntigravityProgress(asking, 0).status).toBe('working');
    const atStart = activityAfterAntigravityProgress(NO_ACTIVITY, 4);
    expect(activityAfterAntigravityProgress(atStart, 0).status).toBeNull();
    const ended = activityAfterAntigravityHook(asking, { ...hook, name: 'Stop' });
    expect(activityAfterAntigravityProgress(ended, 0)).toEqual(ended);
    expect(activityAfterAntigravityProgress(working, 2)).toBe(working);
  });
});
