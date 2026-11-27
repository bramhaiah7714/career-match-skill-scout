export interface ExtractedPdf {
  text: string;
  pageCount: number;
  wordCount: number;
}

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export async function extractTextFromPdf(file: File): Promise<ExtractedPdf> {
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    throw new Error("Please upload a PDF file (.pdf).");
  }
  if (file.size === 0) {
    throw new Error("That PDF file is empty.");
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("PDF file is too large. Please upload a file under 10 MB.");
  }

  const buffer = await file.arrayBuffer();
  const { extractText } = await import("unpdf");
  const { text, totalPages } = await extractText(new Uint8Array(buffer), {
    mergePages: true,
  });

  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length < 30) {
    throw new Error(
      "Could not read text from this PDF. If it is a scanned image, please upload a text-based PDF.",
    );
  }

  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  return { text: cleaned, pageCount: totalPages, wordCount };
}