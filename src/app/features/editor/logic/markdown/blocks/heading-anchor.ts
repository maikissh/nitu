export function headingAnchor(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

export function headingAt(titles: readonly string[], anchor: string): number {
  const wanted = decoded(anchor.replace(/^#/, '')).toLowerCase();
  const seen = new Map<string, number>();
  return titles.findIndex((title) => {
    const base = headingAnchor(title);
    const times = seen.get(base) ?? 0;
    seen.set(base, times + 1);
    return (times ? `${base}-${times}` : base) === wanted;
  });
}

function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
