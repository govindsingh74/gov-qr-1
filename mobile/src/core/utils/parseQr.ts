import { config } from '../config';

export type ParsedQr =
  | { kind: 'share'; value: string }
  | { kind: 'public'; value: string };

// Accept BioQR share/public links. The origin check is not enforced against
// config.webUrl because the deployed website address can change (custom
// domain, preview URLs) while the app is not rebuilt. This is safe: only the
// token/public id is extracted here — the viewer always loads pages from the
// trusted configured webUrl, never from the scanned URL's host.
export function parseQr(raw: string): ParsedQr | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const shareMatch = /^\/s\/([A-Za-z0-9]+)\/?$/.exec(url.pathname);
  if (shareMatch) return { kind: 'share', value: shareMatch[1] };

  const publicMatch = /^\/p\/([A-Za-z0-9-]+)\/?$/.exec(url.pathname);
  if (publicMatch) return { kind: 'public', value: publicMatch[1] };

  return null;
}

export function viewerHref(parsed: ParsedQr): string {
  return parsed.kind === 'share' ? `/s/${parsed.value}` : `/p/${parsed.value}`;
}

export const configuredWebUrl = config.webUrl;
