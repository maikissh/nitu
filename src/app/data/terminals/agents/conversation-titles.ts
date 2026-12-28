const MAX_TITLE_LENGTH = 80;
const GENERIC = /^(claude( code)?|opencode|oc)$|^new session\b/i;

export function normalizeConversationTitle(title: string): string | null {
  const clean = title
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/^OC \| /, '')
    .trim();
  return !clean || GENERIC.test(clean) ? null : clean.slice(0, MAX_TITLE_LENGTH);
}
