const DRIVE = /^[a-z]:/i;
const URI_DRIVE = /^\/[a-z]:/i;

export function pathToUri(path: string): string {
  const windows = DRIVE.test(path) || path.startsWith('\\\\');
  const slashed = windows ? path.replaceAll('\\', '/') : path;
  const [host, rest] = slashed.startsWith('//') ? splitHost(slashed.slice(2)) : ['', slashed];
  const rooted = rest.startsWith('/') ? rest : `/${rest}`;
  const encoded = rooted
    .split('/')
    .map((segment, index) =>
      windows && index === 1 && DRIVE.test(segment) ? segment : encodeURIComponent(segment),
    )
    .join('/');
  return `file://${host}${encoded}`;
}

export function uriToPath(uri: string): string | null {
  if (!uri.startsWith('file://')) {
    return null;
  }
  const [host, rest] = splitHost(uri.slice('file://'.length));
  let path: string;
  try {
    path = rest.split('/').map(decodeURIComponent).join('/');
  } catch {
    return null;
  }
  if (host) {
    return `\\\\${host}${path.replaceAll('/', '\\')}`;
  }
  return URI_DRIVE.test(path)
    ? path.charAt(1).toUpperCase() + path.slice(2).replaceAll('/', '\\')
    : path;
}

function splitHost(address: string): [string, string] {
  const slash = address.indexOf('/');
  return slash < 0 ? [address, ''] : [address.slice(0, slash), address.slice(slash)];
}
