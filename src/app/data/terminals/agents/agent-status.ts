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

export interface CopilotHookReport extends ClaudeHookReport {
  kind: string | null;
  fatal: boolean;
  subagent: boolean;
}

export type SubagentHookReport = ClaudeHookReport & { subagent: boolean };

export type CursorHookReport = ClaudeHookReport & { status: string | null };

export type GrokHookReport = SubagentHookReport & { kind: string | null };

export type MuseHookReport = SubagentHookReport & { kind: string | null };

export type AntigravityHookReport = SubagentHookReport & { reason: string | null };

export interface CodexHookReport {
  name: string;
  subagent: boolean;
}

export const NO_ACTIVITY: AgentActivity = { status: null, blocked: false, interruptedAt: null };

const QUESTION_TOOLS = [
  'AskUserQuestion',
  'ExitPlanMode',
  'ask_user',
  'ask_user_question',
  'ask_question',
  'exit_plan_mode',
];
const GEMINI_HOOKS: Record<string, string> = {
  BeforeAgent: 'UserPromptSubmit',
  BeforeTool: 'PreToolUse',
  AfterTool: 'PostToolUse',
  AfterAgent: 'Stop',
  SessionEnd: 'SessionEnd',
};
const CURSOR_HOOKS: Record<string, string> = {
  beforeSubmitPrompt: 'UserPromptSubmit',
  postToolUse: 'PostToolUse',
  postToolUseFailure: 'PostToolUseFailure',
};
const CURSOR_ENDS: Record<string, string> = { aborted: 'Interrupt', error: 'StopFailure' };
const ANTIGRAVITY_ENDS: Record<string, string> = {
  USER_CANCELED: 'Interrupt',
  ERROR: 'StopFailure',
};
const MUSE_QUESTIONS = ['permission_prompt', 'question_prompt'];
const PROGRESS_HIDDEN = 0;
const PROGRESS_WARNING = 4;
const COPILOT_QUESTIONS = ['permission_prompt', 'elicitation_dialog'];
const INTERRUPT_WINDOW_MS = 5000;
const URGENCY: readonly AgentStatus[] = ['asking', 'failed', 'done', 'working'];

export function activityAfterClaudeHook(
  activity: AgentActivity,
  hook: ClaudeHookReport,
): AgentActivity {
  return activityWith(activity, claudeStatusFor(hook));
}

export function activityAfterCodexHook(
  activity: AgentActivity,
  hook: CodexHookReport,
): AgentActivity {
  return hook.subagent ? activity : activityWith(activity, codexStatusFor(hook.name));
}

export function activityAfterSharedHook(
  activity: AgentActivity,
  hook: SubagentHookReport,
): AgentActivity {
  return hook.subagent ? activity : activityAfterClaudeHook(activity, hook);
}

export function activityAfterGeminiHook(
  activity: AgentActivity,
  hook: ClaudeHookReport & { kind: string | null },
): AgentActivity {
  const asks = hook.name === 'Notification' && hook.kind === 'ToolPermission';
  const name = asks ? 'PermissionRequest' : (GEMINI_HOOKS[hook.name] ?? '');
  return activityAfterClaudeHook(activity, { ...hook, name });
}

export function activityAfterCursorHook(
  activity: AgentActivity,
  hook: CursorHookReport,
): AgentActivity {
  const name =
    hook.name === 'stop'
      ? (CURSOR_ENDS[hook.status ?? ''] ?? 'Stop')
      : (CURSOR_HOOKS[hook.name] ?? '');
  return activityAfterClaudeHook(activity, { ...hook, name });
}

export function activityAfterGrokHook(
  activity: AgentActivity,
  hook: GrokHookReport,
): AgentActivity {
  if (hook.name === 'Notification') {
    const asks = !hook.subagent && hook.kind === 'permission_prompt';
    return asks ? activityWith(activity, 'asking') : activity;
  }
  const name = hook.name === 'StopCancelled' ? 'Interrupt' : hook.name;
  return activityAfterSharedHook(activity, { ...hook, name });
}

export function activityAfterMuseHook(
  activity: AgentActivity,
  hook: MuseHookReport,
): AgentActivity {
  if (hook.name === 'Notification') {
    const asks = !hook.subagent && MUSE_QUESTIONS.includes(hook.kind ?? '');
    return asks ? activityWith(activity, 'asking') : activity;
  }
  const name = hook.name === 'PostToolBatch' ? 'PostToolUse' : hook.name;
  return activityAfterSharedHook(activity, { ...hook, name });
}

export function activityAfterAntigravityHook(
  activity: AgentActivity,
  hook: AntigravityHookReport,
): AgentActivity {
  if (hook.subagent) {
    return activity;
  }
  if (hook.name === 'Stop') {
    const name = ANTIGRAVITY_ENDS[hook.reason ?? ''] ?? 'Stop';
    return { ...activityAfterClaudeHook(activity, { ...hook, name }), blocked: false };
  }
  const name = hook.name === 'PreInvocation' ? 'UserPromptSubmit' : hook.name;
  return activityAfterClaudeHook(activity, { ...hook, name });
}

export function activityAfterAntigravityProgress(
  activity: AgentActivity,
  state: number,
): AgentActivity {
  if (state === PROGRESS_WARNING) {
    const blocked = activity.blocked || activity.status === 'working';
    return { ...activity, status: 'asking', blocked };
  }
  if (state !== PROGRESS_HIDDEN || activity.status !== 'asking') {
    return activity;
  }
  return { ...activity, status: activity.blocked ? 'working' : null, blocked: false };
}

export function activityAfterCopilotHook(
  activity: AgentActivity,
  hook: CopilotHookReport,
): AgentActivity {
  if (hook.subagent) {
    return activity;
  }
  switch (hook.name) {
    case 'Notification':
      return COPILOT_QUESTIONS.includes(hook.kind ?? '')
        ? activityWith(activity, 'asking')
        : activity;
    case 'ErrorOccurred':
      return hook.fatal ? activityWith(activity, 'failed') : activity;
    case 'Stop':
      return activity.status === 'failed' ? activity : activityWith(activity, 'done');
    default:
      return activityAfterClaudeHook(activity, hook);
  }
}

export function activityAfterEscape(activity: AgentActivity): AgentActivity {
  return isBusyStatus(activity.status) ? { ...activity, status: null } : activity;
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

function activityWith(
  activity: AgentActivity,
  status: AgentStatus | null | undefined,
): AgentActivity {
  if (status === undefined || (status === 'working' && activity.blocked)) {
    return activity;
  }
  return { ...activity, status };
}

function codexStatusFor(name: string): AgentStatus | null | undefined {
  switch (name) {
    case 'UserPromptSubmit':
    case 'PreToolUse':
    case 'PostToolUse':
      return 'working';
    case 'PermissionRequest':
      return 'asking';
    case 'Stop':
      return 'done';
    case 'Interrupt':
      return null;
    default:
      return undefined;
  }
}

function claudeStatusFor(hook: ClaudeHookReport): AgentStatus | null | undefined {
  switch (hook.name) {
    case 'PreToolUse':
      return hook.tool && QUESTION_TOOLS.includes(hook.tool) ? 'asking' : 'working';
    case 'UserPromptSubmit':
    case 'PostToolUse':
    case 'ElicitationResult':
    case 'PermissionResult':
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
