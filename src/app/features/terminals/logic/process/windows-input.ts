export function asWindowsKeys(text: string): string {
  return Array.from(text, (character) => `\x1b[0;0;${character.charCodeAt(0)};1;0;1_`).join('');
}
