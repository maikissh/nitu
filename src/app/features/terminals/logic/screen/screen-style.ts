export function loadFont(size: number, family: string): Promise<unknown> {
  return Promise.resolve(document.fonts?.load(`${size}px ${family}`)).catch(() => undefined);
}

export function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--nt-sys-${name}`).trim();
}
