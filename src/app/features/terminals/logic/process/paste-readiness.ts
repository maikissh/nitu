const PASTE_QUIET_MS = 1000;
const PASTE_LATEST_MS = 5000;

export interface PasteMoment {
  now: number;
  outputAt: number;
  reportsStatus: boolean;
  reportedAt: number | null;
  windows: boolean;
}

export function hasSettled({
  now,
  outputAt,
  reportsStatus,
  reportedAt,
  windows,
}: PasteMoment): boolean {
  const quiet = outputAt > 0 && now - outputAt >= PASTE_QUIET_MS;
  if (!reportsStatus) {
    return quiet;
  }
  if (reportedAt === null) {
    return quiet && windows;
  }
  const since = now - reportedAt;
  return since >= PASTE_LATEST_MS || (since >= PASTE_QUIET_MS && quiet);
}
