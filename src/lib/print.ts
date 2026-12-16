import type { PdfDocument } from './pdf';

export type PrintOptions = {
  pages: number[];
  copies: number;
  grayscale: boolean;
  ecoInk: boolean;
  layout: 'fit' | 'poster' | 'multiple' | 'booklet';
  sizeMode: 'fit' | 'actual' | 'shrink';
  pagesPerSheet: 2 | 4 | 6 | 9;
  posterScale: number;
  paper: 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal';
  orientation: 'auto' | 'portrait' | 'landscape';
  margins: 'normal' | 'minimum' | 'none';
  duplex: boolean;
};

type PrintAsset = { url: string; widthPt: number; heightPt: number };
type PrintSheet = Array<PrintAsset | null>;

function pageGroups(assets: PrintAsset[], options: PrintOptions): PrintSheet[] {
  if (options.layout === 'booklet') {
    const pages: Array<PrintAsset | null> = [...assets];
    while (pages.length % 4 !== 0) pages.push(null);
    const sheets: PrintSheet[] = [];
    const total = pages.length;
    for (let index = 0; index < total / 4; index += 1) {
      sheets.push([pages[total - 1 - index * 2], pages[index * 2]]);
      sheets.push([pages[index * 2 + 1], pages[total - 2 - index * 2]]);
    }
    return sheets;
  }
  if (options.layout === 'multiple') {
    const sheets: PrintSheet[] = [];
    for (let index = 0; index < assets.length; index += options.pagesPerSheet) {
      sheets.push(assets.slice(index, index + options.pagesPerSheet));
    }
    return sheets;
  }
  return assets.map((asset) => [asset]);
}

async function makeBlobUrl(canvas: HTMLCanvasElement, quality: number): Promise<string> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Não foi possível gerar a imagem da página.')), quality < 1 ? 'image/jpeg' : 'image/png', quality);
  });
  return URL.createObjectURL(blob);
}

function applyGrayscale(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < image.data.length; index += 4) {
    const gray = Math.round(image.data[index] * 0.2126 + image.data[index + 1] * 0.7152 + image.data[index + 2] * 0.0722);
    image.data[index] = gray;
    image.data[index + 1] = gray;
    image.data[index + 2] = gray;
  }
  context.putImageData(image, 0, 0);
}

async function renderPageAsset(doc: PdfDocument, pageNumber: number, grayscale: boolean, ecoInk: boolean): Promise<PrintAsset> {
  const page = await doc.getPage(pageNumber);
  const natural = page.getViewport({ scale: 1 });
  const canvas = document.createElement('canvas');
  const viewport = page.getViewport({ scale: ecoInk ? 1.5 : 2.4 });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Não foi possível preparar uma página para impressão.');
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  if (grayscale) applyGrayscale(context, canvas);
  const url = await makeBlobUrl(canvas, ecoInk ? 0.72 : 1);
  const asset = { url, widthPt: natural.width, heightPt: natural.height };
  canvas.width = 0;
  canvas.height = 0;
  return asset;
}

async function renderPosterAssets(
  doc: PdfDocument,
  pageNumber: number,
  scalePercent: number,
  grayscale: boolean,
  ecoInk: boolean,
  landscape: boolean,
): Promise<PrintAsset[]> {
  const page = await doc.getPage(pageNumber);
  const natural = page.getViewport({ scale: 1 });
  const canvas = document.createElement('canvas');
  const viewport = page.getViewport({ scale: (ecoInk ? 1.5 : 2) * scalePercent / 100 });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Não foi possível preparar o pôster.');
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  if (grayscale) applyGrayscale(context, canvas);

  const tileWidth = landscape ? 1700 : 1200;
  const tileHeight = landscape ? 1200 : 1700;
  const assets: PrintAsset[] = [];
  for (let y = 0; y < canvas.height; y += tileHeight) {
    for (let x = 0; x < canvas.width; x += tileWidth) {
      const width = Math.min(tileWidth, canvas.width - x);
      const height = Math.min(tileHeight, canvas.height - y);
      const tile = document.createElement('canvas');
      tile.width = width;
      tile.height = height;
      const tileContext = tile.getContext('2d', { alpha: false });
      if (!tileContext) throw new Error('Não foi possível montar uma folha do pôster.');
      tileContext.drawImage(canvas, x, y, width, height, 0, 0, width, height);
      const url = await makeBlobUrl(tile, ecoInk ? 0.72 : 1);
      assets.push({ url, widthPt: natural.width, heightPt: natural.height });
      tile.width = 0;
      tile.height = 0;
    }
  }
  canvas.width = 0;
  canvas.height = 0;
  return assets;
}

function createPrintDom(
  title: string,
  sheets: PrintSheet[],
  options: PrintOptions,
  orientation: 'portrait' | 'landscape',
): { cleanup: () => void } {
  document.getElementById('pdf-print-root')?.remove();
  document.getElementById('pdf-print-style')?.remove();

  const margin = options.margins === 'none' ? '0' : options.margins === 'minimum' ? '3mm' : '8mm';
  const columns = options.layout === 'multiple'
    ? (options.pagesPerSheet === 9 ? 3 : 2)
    : options.layout === 'booklet' ? 2 : 1;
  const rows = options.layout === 'multiple' ? Math.ceil(options.pagesPerSheet / columns) : 1;

  const style = document.createElement('style');
  style.id = 'pdf-print-style';
  style.textContent = `
    @page { size: ${options.paper} ${orientation}; margin: ${margin}; }
    #pdf-print-root { display: none; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
      body.pdf-printing > #root { display: none !important; }
      body.pdf-printing > #pdf-print-root { display: block !important; color: #000 !important; background: #fff !important; width: 100% !important; }
      .pdf-print-sheet { width: 100%; height: calc(100vh - 1mm); display: grid; grid-template-columns: repeat(${columns}, minmax(0, 1fr)); grid-template-rows: repeat(${rows}, minmax(0, 1fr)); gap: 2mm; align-items: center; justify-items: center; overflow: hidden; break-after: page; page-break-after: always; }
      .pdf-print-sheet:last-child { break-after: auto; page-break-after: auto; }
      .pdf-print-cell { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; }
      .pdf-print-cell img { display: block; max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; }
      .pdf-print-cell img.actual-size { width: auto; height: auto; max-width: none; max-height: none; object-fit: initial; }
    }
  `;

  const root = document.createElement('main');
  root.id = 'pdf-print-root';
  root.setAttribute('aria-label', 'Documento preparado para impressão');
  root.dataset.title = title;

  for (const sheet of sheets) {
    const sheetElement = document.createElement('section');
    sheetElement.className = 'pdf-print-sheet';
    for (const asset of sheet) {
      const cell = document.createElement('div');
      cell.className = 'pdf-print-cell';
      if (asset) {
        const image = document.createElement('img');
        image.src = asset.url;
        image.alt = title;
        if (options.sizeMode === 'actual' && options.layout === 'fit') {
          image.className = 'actual-size';
          image.style.width = asset.widthPt + 'pt';
          image.style.height = asset.heightPt + 'pt';
        } else if (options.layout === 'poster') {
          image.style.objectFit = 'contain';
        }
        if (options.grayscale) image.style.filter = 'grayscale(1)';
        cell.append(image);
      }
      sheetElement.append(cell);
    }
    root.append(sheetElement);
  }

  document.head.append(style);
  document.body.append(root);
  document.body.classList.add('pdf-printing');
  return {
    cleanup: () => {
      document.body.classList.remove('pdf-printing');
      root.remove();
      style.remove();
    },
  };
}

export async function printPdfDocument(
  doc: PdfDocument,
  title: string,
  options: PrintOptions,
  onProgress: (message: string) => void = () => undefined,
): Promise<void> {
  if (!options.pages.length) throw new Error('Nenhuma página foi selecionada para impressão.');
  const firstPage = await doc.getPage(options.pages[0]);
  const firstViewport = firstPage.getViewport({ scale: 1 });
  const orientation = options.orientation === 'auto'
    ? (firstViewport.width > firstViewport.height ? 'landscape' : 'portrait')
    : options.orientation;

  const urls: string[] = [];
  let printDom: { cleanup: () => void } | null = null;
  try {
    const assets: PrintAsset[] = [];
    for (let index = 0; index < options.pages.length; index += 1) {
      const pageNumber = options.pages[index];
      onProgress('Preparando página ' + (index + 1) + ' de ' + options.pages.length + '…');
      if (options.layout === 'poster') {
        const posterAssets = await renderPosterAssets(doc, pageNumber, options.posterScale, options.grayscale, options.ecoInk, orientation === 'landscape');
        assets.push(...posterAssets);
        urls.push(...posterAssets.map((asset) => asset.url));
      } else {
        const asset = await renderPageAsset(doc, pageNumber, options.grayscale, options.ecoInk);
        assets.push(asset);
        urls.push(asset.url);
      }
    }

    let sheets = pageGroups(assets, options);
    if (options.copies > 1) {
      const original = sheets;
      sheets = [];
      for (let copy = 0; copy < options.copies; copy += 1) sheets.push(...original);
    }

    printDom = createPrintDom(title, sheets, options, orientation);
    const images = Array.from(document.querySelectorAll<HTMLImageElement>('#pdf-print-root img'));
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));

    const cleanup = () => {
      printDom?.cleanup();
      urls.forEach((url) => URL.revokeObjectURL(url));
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    onProgress('Abrindo as opções de impressão do Windows…');
    window.focus();
    window.print();
  } catch (error) {
    printDom?.cleanup();
    urls.forEach((url) => URL.revokeObjectURL(url));
    throw error;
  }
}
