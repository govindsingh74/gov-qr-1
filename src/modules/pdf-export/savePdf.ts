import type { ReactNode } from 'react';

export interface SaveAndShareResult {
  fileName: string;
  sizeKb: number;
}

export async function savePdf(blob: Blob, fileName: string): Promise<SaveAndShareResult> {
  const sizeKb = Math.round(blob.size / 1024);

  if (typeof navigator.canShare === 'function') {
    const file = new File([blob], fileName, { type: 'application/pdf' });
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName.replace(/\.pdf$/, '') });
        return { fileName, sizeKb };
      }
    } catch {
      /* user dismissed or share failed — fall back to download */
    }
  }

  // Inside a preview container (iframe) programmatic downloads are blocked;
  // open the PDF in a new browser tab so the viewer/download takes over.
  const inIframe = (() => {
    try { return window.self !== window.top; } catch { return true; }
  })();
  if (inIframe) {
    const tabUrl = URL.createObjectURL(blob);
    const opened = window.open(tabUrl, '_blank');
    if (opened) {
      window.setTimeout(() => URL.revokeObjectURL(tabUrl), 60000);
      return { fileName, sizeKb };
    }
    URL.revokeObjectURL(tabUrl);
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { fileName, sizeKb };
}

export interface PdfActionButtonProps {
  data: {
    templateKey?: string | null;
    profile: Record<string, unknown>;
    socialLinks: Array<{ platform: string; handle: string }>;
    education: unknown[];
    experience: unknown[];
  };
  children?: ReactNode;
}

