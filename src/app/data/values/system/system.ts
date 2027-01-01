import type { System } from '../../models';

export function systemFor(userAgent: string): System {
  if (userAgent.includes('Windows')) {
    return 'windows';
  }
  return userAgent.includes('Macintosh') ? 'macos' : 'linux';
}
