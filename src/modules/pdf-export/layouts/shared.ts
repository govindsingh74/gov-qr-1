export const PDF_FOOTER_TEXT = 'Shared via BioQR';

// No content caps: descriptions are shown in full and every entry is included.
export function truncate(text: string | null | undefined): string {
  return text ?? '';
}

export function dateLabel(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return new Date(value).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  } catch {
    return value;
  }
}

export function fileNameFor(name: string | null | undefined): string {
  const clean = (name ?? '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'BioQR';
  return `${clean}_Resume.pdf`;
}
