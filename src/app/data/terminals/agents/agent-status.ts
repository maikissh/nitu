import { ProgramStatus } from '../session/program-status';

export type AgentStatus = 'working' | 'asking' | 'done' | 'failed';

export interface AgentActivity {
  status: AgentStatus | null;
  blocked: boolean;
  interruptedAt: number | null;
}

export interface ClaudeHookReport {
  name: string;
  tool: string | null;
  interrupted: boolean;
  background: boolean;
}

export const NO_ACTIVITY: AgentActivity = { status: null, blocked: false, interruptedAt: null };

const QUESTION_TOOLS = ['AskUserQuestion', 'ExitPlanMode'];
const INTERRUPT_WINDOW_MS = 5000;
const URGENCY: readonly AgentStatus[] = ['asking', 'failed', 'done', 'working'];

export function activityAfterClaudeHook(
  activity: AgentActivity,
  hook: ClaudeHookReport,
): AgentActivity {
  const status = claudeStatusFor(hook);
  if (status === undefined || (status === 'working' && activity.blocked)) {
    return activity;
  }
  return { ...activity, status };
}

export function activityAfterClaudeReport(
  activity: AgentActivity,
  report: ProgramStatus,
): AgentActivity {
  if (report.id) {
    return activity;
  }
  if (report.state === 'blocked') {
    return { ...activity, blocked: true };
  }
  const granted = activity.blocked && report.state === 'working' && activity.status === 'asking';
  const stopped = report.state === 'idle' && activity.status === 'working';
  const status = granted ? 'working' : stopped ? null : activity.status;
  return { ...activity, blocked: false, status };
}

export function activityAfterOpenCodeReport(
  activity: AgentActivity,
  report: ProgramStatus,
  now: number,
): AgentActivity {
  if (report.id) {
    return activity;
  }
  switch (report.state) {
    case 'working':
      return { ...activity, status: 'working' };
    case 'blocked':
      return { ...activity, status: 'asking' };
    case 'idle':
    case 'done':
    case 'error': {
      const interrupted =
        activity.interruptedAt !== null && now - activity.interruptedAt < INTERRUPT_WINDOW_MS;
      const finished = activity.status === 'working' && !interrupted;
      const failed = report.state === 'error' || activity.status === 'failed';
      const ended = finished || isEndedStatus(activity.status);
      const status = !ended ? null : failed ? 'failed' : 'done';
      return { ...activity, status, interruptedAt: null };
    }
    case 'clear':
      return NO_ACTIVITY;
  }
}

export function activityAfterInterrupt(activity: AgentActivity, now: number): AgentActivity {
  return activity.status === null ? activity : { ...activity, interruptedAt: now };
}

export function isBusyStatus(status: AgentStatus | null): boolean {
  return status === 'working' || status === 'asking';
}

export function isEndedStatus(status: AgentStatus | null): boolean {
  return status === 'done' || status === 'failed';
}

export function mostUrgentStatus(statuses: readonly (AgentStatus | null)[]): AgentStatus | null {
  return URGENCY.find((status) => statuses.includes(status)) ?? null;
}

function claudeStatusFor(hook: ClaudeHookReport): AgentStatus | null | undefined {
  switch (hook.name) {
    case 'PreToolUse':
      return hook.tool && QUESTION_TOOLS.includes(hook.tool) ? 'asking' : 'working';
    case 'UserPromptSubmit':
    case 'PostToolUse':
    case 'ElicitationResult':
      return 'working';
    case 'PostToolUseFailure':
      return hook.interrupted ? null : 'working';
    case 'PermissionRequest':
    case 'Elicitation':
      return 'asking';
    case 'Stop':
      return hook.background ? 'working' : 'done';
    case 'StopFailure':
      return hook.background ? 'working' : 'failed';
    case 'Interrupt':
    case 'SessionEnd':
      return null;
    default:
      return undefined;
  }
}
