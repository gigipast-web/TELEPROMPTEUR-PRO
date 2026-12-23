import { PartitionPage } from '../types';

export interface ImportedPartitionResult {
  title: string;
  pages: PartitionPage[];
  format: 'pdf' | 'image';
}

const MAX_RENDER_WIDTH = 1400;
const MAX_PDF_PAGES = 40;

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

export function isImageFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    file.type.startsWith('image/') ||
    name.endsWith('.png') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.webp')
  );
}

export function isPdfFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type === 'application/pdf' || name.endsWith('.pdf');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Impossible de charger cette image.'));
    img.src = src;
  });
}

async function compressImageFile(file: File, index: number): Promise<PartitionPage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = img.naturalWidth > MAX_RENDER_WIDTH ? MAX_RENDER_WIDTH / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexte graphique indisponible.');

    // White background so transparent PNG scores remain crisp
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    return { index, dataUrl, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function importPartitionImages(files: File[]): Promise<ImportedPartitionResult> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, 'fr', { numeric: true })
  );
  const pages: PartitionPage[] = [];
  for (let i = 0; i < sorted.length; i++) {
    pages.push(await compressImageFile(sorted[i], i));
  }
  const firstName = stripExtension(sorted[0]?.name || 'Partition');
  return {
    title: sorted.length > 1 ? firstName.replace(/\s*\d+$/, '').trim() || firstName : firstName,
    pages,
    format: 'image',
  };
}

export async function importPartitionPdf(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<ImportedPartitionResult> {
  const [pdfjsLib, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const pages: PartitionPage[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetScale = Math.min(2.2, MAX_RENDER_WIDTH / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexte graphique indisponible.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    pages.push({
      index: pageNum - 1,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
    });
  }

  return {
    title: stripExtension(file.name) || 'Partition PDF',
    pages,
    format: 'pdf',
  };
}
