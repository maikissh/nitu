export function terminalFontFamily(font: string, fallback: string): string {
  const name = font.replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ');
  return `"${name}", ${fallback}`;
}
