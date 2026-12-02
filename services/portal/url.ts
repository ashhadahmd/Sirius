export type ParsedUrl = { host: string; path: string; query: string };

export function parseUrl(url: string): ParsedUrl | null {
  const match = url.match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)([^?#]*)(?:\?([^#]*))?/i);
  if (!match) return null;
  return { host: match[1].toLowerCase(), path: match[2] || '/', query: match[3] ?? '' };
}

export function getQueryParam(query: string, name: string): string | null {
  for (const pair of query.split('&')) {
    const [key, ...rest] = pair.split('=');
    if (decodeURIComponent(key) === name) {
      return decodeURIComponent(rest.join('=').replace(/\+/g, ' '));
    }
  }
  return null;
}

export function pathStartsWith(path: string, prefix: string): boolean {
  return path.toLowerCase().startsWith(prefix.toLowerCase());
}
