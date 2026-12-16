import { useEffect, useRef, useState } from 'react';
import { Printer, X, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import { renderPage, type PdfDocument } from '../lib/pdf';
import type { PrintOptions } from '../lib/print';

type Props = {
  open: boolean;
  pdf: PdfDocument;
  filename: string;
  pageCount: number;
  currentPage: number;
  printing: boolean;
  onClose: () => void;
  onPrint: (options: PrintOptions) => void;
};

type PageChoice = 'all' | 'current' | 'range';
type LayoutChoice = PrintOptions['layout'];

function parsePageRange(value: string, total: number): number[] {
  const result = new Set<number>();
  const parts = value.split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Informe as páginas que deseja imprimir.');
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Use um intervalo como 1-5 ou páginas separadas por vírgula, como 1,3,5.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end < start || end > total) throw new Error('O intervalo informado está fora das páginas deste documento.');
    for (let page = start; page <= end; page += 1) result.add(page);
  }
  return Array.from(result).sort((a, b) => a - b);
}

export function PrintDialog({ open, pdf, filename, pageCount, currentPage, printing, onClose, onPrint }: Props) {
  const [pageChoice, setPageChoice] = useState<PageChoice>('all');
  const [range, setRange] = useState('1-' + pageCount);
  const [copies, setCopies] = useState(1);
  const [grayscale, setGrayscale] = useState(true);
  const [ecoInk, setEcoInk] = useState(false);
  const [layout, setLayout] = useState<LayoutChoice>('fit');
  const [sizeMode, setSizeMode] = useState<'fit' | 'actual' | 'shrink'>('fit');
  const [pagesPerSheet, setPagesPerSheet] = useState<2 | 4 | 6 | 9>(2);
  const [posterScale, setPosterScale] = useState(150);
  const [paper, setPaper] = useState<PrintOptions['paper']>('A4');
  const [orientation, setOrientation] = useState<PrintOptions['orientation']>('auto');
  const [margins, setMargins] = useState<PrintOptions['margins']>('normal');
  const [duplex, setDuplex] = useState(false);
  const [moreOptions, setMoreOptions] = useState(false);
  const [previewPage, setPreviewPage] = useState(currentPage);
  const [error, setError] = useState('');
  const previewCanvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setRange('1-' + pageCount);
    setPreviewPage(currentPage);
    setPageChoice('all');
  }, [pageCount, currentPage]);

  useEffect(() => {
    if (!open || !previewCanvas.current) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | undefined;
    const draw = async () => {
      try {
        task = await renderPage(pdf, previewPage, previewCanvas.current!, 0.48);
        if (cancelled) { task.cancel(); return; }
        await task.promise;
      } catch (drawError) {
        if (!cancelled && !(drawError instanceof Error && drawError.name === 'RenderingCancelledException')) {
          console.warn('Falha ao gerar pré-visualização de impressão', drawError);
        }
      }
    };
    void draw();
    return () => { cancelled = true; task?.cancel(); };
  }, [open, pdf, previewPage]);

  if (!open) return null;

  const handlePrint = () => {
    setError('');
    try {
      const pages = pageChoice === 'all'
        ? Array.from({ length: pageCount }, (_, index) => index + 1)
        : pageChoice === 'current'
          ? [currentPage]
          : parsePageRange(range, pageCount);
      onPrint({
        pages,
        copies: Math.max(1, Math.min(99, copies)),
        grayscale,
        ecoInk,
        layout,
        sizeMode,
        pagesPerSheet,
        posterScale,
        paper,
        orientation,
        margins,
        duplex,
      });
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : 'Verifique as opções de impressão.');
    }
  };

  return (
    <div className="print-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !printing) onClose();
    }}>
      <section className="print-dialog" role="dialog" aria-modal="true" aria-labelledby="print-dialog-title">
        <header className="print-dialog-header">
          <h2 id="print-dialog-title">Imprimir</h2>
          <span className="print-file-name" title={filename}>{filename}</span>
          <button className="print-close" onClick={onClose} disabled={printing} aria-label="Fechar"><X size={19}/></button>
        </header>

        <div className="print-printer-row">
          <div className="print-printer-label">Impressora:</div>
          <div className="print-printer-select">
            <Printer size={17}/>
            <span>Escolher impressora na janela do Windows</span>
            <span className="print-select-chevron">▾</span>
          </div>
          <button className="print-secondary-button" disabled title="As propriedades específicas são fornecidas pelo driver da impressora no Windows.">Propriedades</button>
          <button className="print-secondary-button" disabled title="As opções avançadas são fornecidas pelo driver da impressora no Windows.">Avançado</button>
          <span className="print-help"><Info size={16}/></span>
        </div>
        <p className="print-printer-note">A impressora instalada, as propriedades e os recursos do driver serão selecionados na etapa do Windows.</p>

        <div className="print-dialog-body">
          <div className="print-settings-column">
            <section className="print-panel">
              <div className="print-panel-title">Páginas a serem impressas</div>
              <div className="print-page-choice-row">
                <label><input type="radio" name="print-pages" checked={pageChoice === 'all'} onChange={() => setPageChoice('all')}/> Tudo</label>
                <label><input type="radio" name="print-pages" checked={pageChoice === 'current'} onChange={() => setPageChoice('current')}/> Atual</label>
                <label><input type="radio" name="print-pages" checked={pageChoice === 'range'} onChange={() => setPageChoice('range')}/> Páginas</label>
                <input className="print-range-input" value={range} onChange={(event) => setRange(event.target.value)} disabled={pageChoice !== 'range'} aria-label="Intervalo de páginas" placeholder="Ex.: 1-5, 8, 10-12"/>
              </div>
              <button className="print-more-toggle" onClick={() => setMoreOptions((value) => !value)}>{moreOptions ? '▾' : '▸'} Mais opções</button>
              {moreOptions && (
                <div className="print-extra-options">
                  <label><input type="checkbox" checked={duplex} onChange={(event) => setDuplex(event.target.checked)}/> Imprimir em ambos os lados (solicitar ao driver)</label>
                  <p>O modo frente e verso depende da impressora e será confirmado nas propriedades do Windows.</p>
                </div>
              )}
            </section>

            <section className="print-panel">
              <div className="print-panel-title">Cópias e tinta</div>
              <div className="print-copies-row">
                <label htmlFor="print-copies">Cópias:</label>
                <input id="print-copies" type="number" min="1" max="99" value={copies} onChange={(event) => setCopies(Number(event.target.value) || 1)}/>
                <label className="print-check"><input type="checkbox" checked={grayscale} onChange={(event) => setGrayscale(event.target.checked)}/> Imprimir em escala de cinza (preto e branco)</label>
                <label className="print-check"><input type="checkbox" checked={ecoInk} onChange={(event) => setEcoInk(event.target.checked)}/> Economizar tinta/toner</label>
              </div>
            </section>

            <section className="print-panel print-sizing-panel">
              <div className="print-panel-title">Dimensionamento de páginas e manuseio</div>
              <div className="print-layout-tabs" role="tablist" aria-label="Modo de impressão">
                <button className={layout === 'fit' ? 'active' : ''} onClick={() => setLayout('fit')}>Tamanho</button>
                <button className={layout === 'poster' ? 'active' : ''} onClick={() => setLayout('poster')}>Pôster</button>
                <button className={layout === 'multiple' ? 'active' : ''} onClick={() => setLayout('multiple')}>Múltiplo</button>
                <button className={layout === 'booklet' ? 'active' : ''} onClick={() => setLayout('booklet')}>Livreto</button>
              </div>

              {layout === 'fit' && (
                <div className="print-layout-options">
                  <label><input type="radio" name="print-size" checked={sizeMode === 'fit'} onChange={() => setSizeMode('fit')}/> Ajustar</label>
                  <label><input type="radio" name="print-size" checked={sizeMode === 'actual'} onChange={() => setSizeMode('actual')}/> Tamanho real</label>
                  <label><input type="radio" name="print-size" checked={sizeMode === 'shrink'} onChange={() => setSizeMode('shrink')}/> Reduzir páginas muito grandes</label>
                </div>
              )}
              {layout === 'poster' && (
                <div className="print-layout-options print-poster-options">
                  <label htmlFor="poster-scale">Escala do pôster:</label>
                  <input id="poster-scale" type="number" min="100" max="400" step="10" value={posterScale} onChange={(event) => setPosterScale(Math.max(100, Math.min(400, Number(event.target.value) || 100)))}/>
                  <span>% — divide a página em várias folhas</span>
                </div>
              )}
              {layout === 'multiple' && (
                <div className="print-layout-options">
                  <label htmlFor="pages-per-sheet">Páginas por folha:</label>
                  <select id="pages-per-sheet" value={pagesPerSheet} onChange={(event) => setPagesPerSheet(Number(event.target.value) as 2 | 4 | 6 | 9)}>
                    <option value={2}>2 páginas</option><option value={4}>4 páginas</option><option value={6}>6 páginas</option><option value={9}>9 páginas</option>
                  </select>
                </div>
              )}
              {layout === 'booklet' && (
                <div className="print-layout-options print-booklet-note">
                  <strong>Impressão em livreto</strong>
                  <p>As páginas serão reorganizadas em pares para dobrar ao meio. Ative frente e verso nas opções do driver da impressora.</p>
                  <label><input type="checkbox" checked={duplex} onChange={(event) => setDuplex(event.target.checked)}/> Imprimir em ambos os lados</label>
                </div>
              )}
            </section>

            <section className="print-panel print-paper-panel">
              <div className="print-panel-title">Papel e orientação</div>
              <div className="print-paper-grid">
                <label>Tamanho do papel
                  <select value={paper} onChange={(event) => setPaper(event.target.value as PrintOptions['paper'])}>
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="A3">A3 (297 × 420 mm)</option>
                    <option value="A5">A5 (148 × 210 mm)</option>
                    <option value="Letter">Carta (Letter)</option>
                    <option value="Legal">Ofício (Legal)</option>
                  </select>
                </label>
                <label>Orientação
                  <select value={orientation} onChange={(event) => setOrientation(event.target.value as PrintOptions['orientation'])}>
                    <option value="auto">Automático</option>
                    <option value="portrait">Retrato</option>
                    <option value="landscape">Paisagem</option>
                  </select>
                </label>
                <label>Margens
                  <select value={margins} onChange={(event) => setMargins(event.target.value as PrintOptions['margins'])}>
                    <option value="normal">Padrão</option>
                    <option value="minimum">Mínimas</option>
                    <option value="none">Sem margens*</option>
                  </select>
                </label>
              </div>
              <p className="print-paper-note">* A impressão sem margens depende do suporte da impressora e do papel selecionado.</p>
            </section>

            <section className="print-panel print-forms-panel">
              <div className="print-panel-title">Formulários e comentários</div>
              <div className="print-forms-row">
                <span>Conteúdo do PDF</span>
                <span className="print-forms-value">Documento original</span>
                <span className="print-forms-info" title="Os formulários já fazem parte da renderização do PDF.">ⓘ</span>
              </div>
            </section>
          </div>

          <aside className="print-preview-column">
            <div className="print-preview-meta"><span>Pré-visualização</span><strong>{paper} · {orientation === 'auto' ? 'Automático' : orientation === 'portrait' ? 'Retrato' : 'Paisagem'}</strong></div>
            <div className={'print-preview-paper ' + (orientation === 'landscape' ? 'landscape' : '')}>
              <canvas ref={previewCanvas}/>
            </div>
            <div className="print-preview-nav">
              <button onClick={() => setPreviewPage((value) => Math.max(1, value - 1))} disabled={previewPage <= 1}><ChevronLeft size={17}/></button>
              <span>Página {previewPage} de {pageCount}</span>
              <button onClick={() => setPreviewPage((value) => Math.min(pageCount, value + 1))} disabled={previewPage >= pageCount}><ChevronRight size={17}/></button>
            </div>
            <div className="print-preview-summary">
              {pageChoice === 'all' ? pageCount : pageChoice === 'current' ? 1 : range}
              {' '}página(s) selecionada(s) · {copies} cópia(s)
            </div>
            <div className="print-driver-note"><Info size={15}/> A impressora e os recursos próprios do equipamento aparecem na janela de impressão do Windows.</div>
          </aside>
        </div>

        {error && <div className="print-validation-error">{error}</div>}
        <footer className="print-dialog-footer">
          <div className="print-footer-hint">PDF preparado localmente neste dispositivo.</div>
          <button className="print-secondary-button print-cancel-button" onClick={onClose} disabled={printing}>Cancelar</button>
          <button className="print-confirm-button" onClick={handlePrint} disabled={printing}>{printing ? 'Preparando…' : <><Printer size={16}/> Imprimir</>}</button>
        </footer>
      </section>
    </div>
  );
}
