import {
  AgentActivity,
  ClaudeHookReport,
  NO_ACTIVITY,
  activityAfterClaudeHook,
  activityAfterClaudeReport,
  activityAfterInterrupt,
  activityAfterOpenCodeReport,
  mostUrgentStatus,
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
