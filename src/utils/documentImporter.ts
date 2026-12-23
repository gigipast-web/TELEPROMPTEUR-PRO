export interface ImportedFileResult {
  title: string;
  content: string;
  format: 'txt' | 'docx' | 'pdf';
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function importTxt(file: File): Promise<ImportedFileResult> {
  const text = await file.text();
  return {
    title: stripExtension(file.name) || 'Document importé',
    content: normalizeText(text),
    format: 'txt',
  };
}

async function importDocx(file: File): Promise<ImportedFileResult> {
  const mammothModule = await import('mammoth');
  const mammoth = mammothModule.default ?? mammothModule;
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return {
    title: stripExtension(file.name) || 'Document Word',
    content: normalizeText(result.value),
    format: 'docx',
  };
}

async function importPdf(file: File): Promise<ImportedFileResult> {
  const [pdfjsLib, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pages: string[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const text = item.str;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = text;
      } else {
        currentLine += currentLine && text && !currentLine.endsWith(' ') ? ` ${text}` : text;
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    if (lines.length > 0) pages.push(lines.join('\n'));
  }

  return {
    title: stripExtension(file.name) || 'Document PDF',
    content: normalizeText(pages.join('\n\n')),
    format: 'pdf',
  };
}

export async function importDocumentFile(file: File): Promise<ImportedFileResult> {
  const name = file.name.toLowerCase();
  if (
    name.endsWith('.txt') ||
    name.endsWith('.md') ||
    name.endsWith('.cho') ||
    name.endsWith('.chopro') ||
    name.endsWith('.pro') ||
    name.endsWith('.crd') ||
    file.type === 'text/plain'
  ) {
    return importTxt(file);
  }
  if (name.endsWith('.docx')) {
    return importDocx(file);
  }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    return importPdf(file);
  }
  throw new Error(
    'Format non pris en charge. Importez un fichier Word (.docx), PDF (.pdf) ou texte (.txt).'
  );
}
