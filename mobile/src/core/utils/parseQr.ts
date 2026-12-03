import { config } from '../config';

export type ParsedQr =
  | { kind: 'share'; value: string }
  | { kind: 'public'; value: string };

// Only BioQR URLs are ever accepted from a scan; anything else is rejected
// so the app never opens arbitrary links.
export function parseQr(raw: string): ParsedQr | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.origin !== config.webUrl) return null;

  const shareMatch = /^\/s\/([A-Za-z0-9]+)\/?$/.exec(url.pathname);
  if (shareMatch) return { kind: 'share', value: shareMatch[1] };

  const publicMatch = /^\/p\/([A-Za-z0-9-]+)\/?$/.exec(url.pathname);
  if (publicMatch) return { kind: 'public', value: publicMatch[1] };

  return null;
}

export function viewerHref(parsed: ParsedQr): string {
  return parsed.kind === 'share' ? `/s/${parsed.value}` : `/p/${parsed.value}`;
}
