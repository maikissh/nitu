import { invoke } from '@tauri-apps/api/core';

export interface UsageWindow {
  used: number;
  resetsAt: number;
}

export interface ClaudeUsage {
  fiveHour: UsageWindow | null;
  sevenDay: UsageWindow | null;
  at: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const SAME_READING_MS = MINUTE;

export function readClaudeUsage(): Promise<ClaudeUsage | null> {
  return invoke<ClaudeUsage | null>('read_claude_usage');
}

export function parseClaudeUsage(stored: unknown): ClaudeUsage | null {
  if (!isRecord(stored) || !isAmount(stored['at'])) {
    return null;
  }
  const fiveHour = parseWindow(stored['fiveHour']);
  const sevenDay = parseWindow(stored['sevenDay']);
  return fiveHour || sevenDay ? { fiveHour, sevenDay, at: stored['at'] } : null;
}

export function isNewReading(kept: ClaudeUsage | undefined, read: ClaudeUsage): boolean {
  return (
    !kept ||
    read.at - kept.at >= SAME_READING_MS ||
    JSON.stringify([read.fiveHour, read.sevenDay]) !==
      JSON.stringify([kept.fiveHour, kept.sevenDay])
  );
}

export function usagePercent(window: UsageWindow, remaining: boolean, now: number): number {
  const used = window.resetsAt * 1000 <= now ? 0 : Math.min(100, Math.max(0, window.used));
  return Math.round(remaining ? 100 - used : used);
}

export function formatDuration(milliseconds: number): string {
  const days = Math.floor(milliseconds / DAY);
  const hours = Math.floor((milliseconds % DAY) / HOUR);
  const minutes = Math.floor((milliseconds % HOUR) / MINUTE);
  if (days > 0) {
    return `${days} d ${hours} h`;
  }
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}

function parseWindow(stored: unknown): UsageWindow | null {
  return isRecord(stored) && isAmount(stored['used']) && isAmount(stored['resetsAt'])
    ? { used: stored['used'], resetsAt: stored['resetsAt'] }
    : null;
}

function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
