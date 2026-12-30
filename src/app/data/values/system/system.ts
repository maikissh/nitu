import type { System } from '../../models';

export function systemFor(userAgent: string): System {
  return userAgent.includes('Windows') ? 'windows' : 'linux';
}
