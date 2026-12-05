import type { ComponentType } from 'react';
import type { PdfLayoutProps } from './parts';
import ClassicPdf from './ClassicPdf';
import ModernPdf from './ModernPdf';
import MinimalPdf from './MinimalPdf';
import ExecutivePdf from './ExecutivePdf';
import CreativePdf from './CreativePdf';

export interface PdfLayoutDefinition {
  component: ComponentType<PdfLayoutProps>;
}

// Keyed by template key so every template in the Templates picker has a
// matching PDF layout; unknown keys fall back to classic.
export const pdfLayoutRegistry: Record<string, PdfLayoutDefinition> = {
  classic: { component: ClassicPdf },
  modern: { component: ModernPdf },
  minimal: { component: MinimalPdf },
  executive: { component: ExecutivePdf },
  creative: { component: CreativePdf },
};

export function resolvePdfLayout(key: string | null | undefined): PdfLayoutDefinition {
  return pdfLayoutRegistry[key ?? ''] ?? pdfLayoutRegistry.classic;
}
