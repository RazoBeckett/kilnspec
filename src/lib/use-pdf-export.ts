"use client";

import html2pdf from "html2pdf.js";
import * as React from "react";

interface UsePdfExportOptions {
  filename: string;
}

export function usePdfExport(options: UsePdfExportOptions) {
  const [isGenerating, setIsGenerating] = React.useState(false);

  const generatePdf = React.useCallback(
    async (element: HTMLElement | null) => {
      if (!element) {
        return;
      }

      setIsGenerating(true);

      try {
        const opt = {
          margin: 1,
          filename: options.filename.replace(".md", ".pdf"),
          image: { type: "jpeg" as const, quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            letterRendering: true,
          },
          jsPDF: {
            unit: "in" as const,
            format: "letter" as const,
            orientation: "portrait" as const,
          },
        };

        await html2pdf().set(opt).from(element).save();
      } catch (error) {
        console.error("[PDF Export] Failed to generate PDF:", error);
      } finally {
        setIsGenerating(false);
      }
    },
    [options.filename],
  );

  return {
    generatePdf,
    isGenerating,
  };
}
