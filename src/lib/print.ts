import type { PdfDocument } from './pdf';

export async function printPdfDocument(
  doc: PdfDocument,
  title: string,
  onProgress: (message: string) => void = () => undefined,
): Promise<void> {
  // Open synchronously in the click handler so the browser does not block the popup.
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('O navegador bloqueou a janela de impressão. Permita pop-ups para este site e tente novamente.');
  }

  const escapeMap: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  const safeTitle = title.replace(/[&<>"']/g, (character) => escapeMap[character] ?? character);

  const printDoc = printWindow.document;
  printDoc.open();
  printDoc.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Imprimir — ${safeTitle}</title>
  <style>
    @page { margin: 8mm; }
    html, body { margin: 0; padding: 0; background: #fff; }
    body { color: #111; font-family: Arial, sans-serif; }
    .print-status { padding: 24px; color: #39465a; font-size: 14px; }
    .print-pages { width: 100%; }
    .print-page { width: 100%; margin: 0; padding: 0; text-align: center; break-after: page; page-break-after: always; }
    .print-page img { display: block; width: 100%; height: auto; max-width: 100%; margin: 0 auto; object-fit: contain; }
    .print-page:last-child { break-after: auto; page-break-after: auto; }
    @media print {
      .print-status { display: none; }
      .print-page { break-after: page; page-break-after: always; }
      .print-page:last-child { break-after: auto; page-break-after: auto; }
    }
  </style>
</head>
<body>
  <div class="print-status" id="print-status">Preparando documento para impressão…</div>
  <main class="print-pages" id="print-pages"></main>
</body>
</html>`);
  printDoc.close();

  const status = printDoc.getElementById('print-status');
  const pages = printDoc.getElementById('print-pages');
  if (!pages) {
    printWindow.close();
    throw new Error('Não foi possível montar a pré-visualização de impressão.');
  }

  const imageUrls: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      onProgress(`Preparando página ${pageNumber} de ${doc.numPages} para impressão…`);

      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 3 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error(`Não foi possível preparar a página ${pageNumber}.`);

      await page.render({ canvas, canvasContext: context, viewport }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error(`Não foi possível gerar a imagem da página ${pageNumber}.`));
        }, 'image/png');
      });
      const imageUrl = URL.createObjectURL(blob);
      imageUrls.push(imageUrl);

      const section = printDoc.createElement('section');
      section.className = 'print-page';
      const image = printDoc.createElement('img');
      image.src = imageUrl;
      image.alt = `Página ${pageNumber}`;
      section.append(image);
      pages.append(section);

      // Release the large rendering surface before moving to the next page.
      canvas.width = 0;
      canvas.height = 0;
    }

    if (status) status.remove();
    const images = Array.from(printDoc.querySelectorAll('img'));
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));

    const cleanup = () => imageUrls.forEach((url) => URL.revokeObjectURL(url));
    printWindow.addEventListener('afterprint', () => {
      cleanup();
      printWindow.close();
    }, { once: true });
    printWindow.addEventListener('beforeunload', cleanup, { once: true });

    printWindow.focus();
    printWindow.print();
    onProgress('Janela de impressão aberta. Escolha a impressora e as opções desejadas.');
  } catch (error) {
    imageUrls.forEach((url) => URL.revokeObjectURL(url));
    printWindow.close();
    throw error;
  }
}
