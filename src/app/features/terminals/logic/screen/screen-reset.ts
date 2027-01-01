const LEAVE_ALTERNATE_SCREEN = '\x1b[?1047l';
const RESET_MODES =
  '\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[?2004l\x1b[?1l\x1b>\x1b[?25h\x1b[0m\x1b7\x1b[?6l\x1b[r\x1b8\x1b[?7h\r\n';

export function leaveAgentSequence(alternate: boolean, message: string | null): string {
  const error = message ? `\x1b[31m${message}\x1b[0m\r\n` : '';
  return `${alternate ? LEAVE_ALTERNATE_SCREEN : ''}${RESET_MODES}${error}`;
}
