const FRONT_MATTER = /^---\n(?:[\s\S]*?\n)??---(?:\n+|$)/;

export function splitFrontMatter(text: string): { head: string; body: string } {
  const head = FRONT_MATTER.exec(text)?.[0] ?? '';
  return { head, body: text.slice(head.length) };
}
