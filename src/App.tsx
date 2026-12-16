import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Clock3, CloudOff,
  Download, FilePlus2, FileText, FolderOpen, Heart, Home, Printer,
  Maximize2, Minus, MoreHorizontal, PanelLeftClose, PanelLeftOpen,
  Plus, Search, ShieldCheck, Moon, Sun, Star, RotateCw,
  Upload, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { deletePdf, listPdfs, savePdf, updatePdf, type StoredPdf } from './lib/db';
import { formatBytes, getPageText, loadPdf, renderPage, type PdfDocument } from './lib/pdf';
import { printPdfDocument, type PrintOptions } from './lib/print';
import { PrintDialog } from './components/PrintDialog';

type Section = 'home' | 'recent' | 'favorites';
type SearchHit = { page: number; excerpt: string; count: number };

function PageThumbnail({ doc, pageNumber, selected, onSelect }: {
  doc: PdfDocument;
  pageNumber: number;
  selected: boolean;
  onSelect: (page: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<unknown> } | undefined;
    const start = async () => {
      try {
        renderTask = await renderPage(doc, pageNumber, canvas, 0.16);
        if (cancelled) renderTask.cancel();
        else await renderTask.promise;
      } catch (error) {
        if (!cancelled && !(error instanceof Error && error.name === 'RenderingCancelledException')) {
          console.warn('Não foi possível gerar a miniatura da página', pageNumber, error);
        }
      }
    };
    const root = canvas.closest('.thumb-list');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void start();
        }
      }, { root, rootMargin: '180px' });
      observer.observe(canvas);
      return () => { cancelled = true; observer.disconnect(); renderTask?.cancel(); };
    }
    void start();
    return () => { cancelled = true; renderTask?.cancel(); };
  }, [doc, pageNumber]);

  return (
    <button className={`thumb-item ${selected ? 'selected' : ''}`} onClick={() => onSelect(pageNumber)}>
      <div className="thumb-paper"><canvas ref={canvasRef} /></div>
      <small>{pageNumber}</small>
    </button>
  );
}

function App() {
  const [documents, setDocuments] = useState<StoredPdf[]>([]);
  const [active, setActive] = useState<StoredPdf | null>(null);
  const [pdf, setPdf] = useState<PdfDocument | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1.05);
  const [rotation, setRotation] = useState(0);
  const [section, setSection] = useState<Section>('home');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showThumbs, setShowThumbs] = useState(true);
  const [loading, setLoading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [status, setStatus] = useState('Seus arquivos ficam neste dispositivo');
  const [dragging, setDragging] = useState(false);
  const [dark, setDark] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const renderTaskRef = useRef(0);
  const activeRenderTaskRef = useRef<{ cancel: () => void; promise: Promise<unknown> } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const refreshLibrary = useCallback(async () => {
    try { setDocuments(await listPdfs()); }
    catch { setStatus('O navegador não permitiu acessar o armazenamento local.'); }
  }, []);

  useEffect(() => { void refreshLibrary(); }, [refreshLibrary]);

  const openStored = useCallback(async (item: StoredPdf) => {
    setLoading(true);
    setStatus('Abrindo documento…');
    try {
      const loaded = await loadPdf(item.data);
      setPdf(loaded);
      setActive(item);
      setPage(1);
      setPageCount(loaded.numPages);
      setScale(1.05);
      setRotation(0);
      setHits([]);
      setQuery('');
      setShowSearch(false);
      const updated = { ...item, lastOpenedAt: Date.now() };
      await updatePdf(updated);
      await refreshLibrary();
      setStatus(`${loaded.numPages} páginas · armazenamento local`);
    } catch (error) {
      console.error(error);
      setStatus('Não foi possível abrir este PDF. O arquivo pode estar danificado ou protegido.');
    } finally { setLoading(false); }
  }, [refreshLibrary]);

  useEffect(() => {
    let cancelled = false;
    const taskId = ++renderTaskRef.current;
    async function draw() {
      if (!pdf || !canvasRef.current) return;
      let task: { cancel: () => void; promise: Promise<unknown> } | undefined;
      try {
        task = await renderPage(pdf, page, canvasRef.current, scale, rotation);
        if (cancelled || taskId !== renderTaskRef.current) { task.cancel(); return; }
        activeRenderTaskRef.current = task;
        await task.promise;
        if (!cancelled && taskId === renderTaskRef.current) setStatus(`Página ${page} de ${pageCount} · documento local`);
      } catch (error) {
        if (!cancelled && !(error instanceof Error && error.name === 'RenderingCancelledException')) console.error(error);
      }
    }
    void draw();
    return () => { cancelled = true; activeRenderTaskRef.current?.cancel(); activeRenderTaskRef.current = null; };
  }, [pdf, page, scale, rotation, pageCount]);

  const importFiles = useCallback(async (files: FileList | File[]) => {
    const pdfs = Array.from(files).filter((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
    if (!pdfs.length) { setStatus('Selecione um arquivo PDF.'); return; }
    setLoading(true);
    try {
      for (const file of pdfs) {
        const item = await savePdf(file);
        if (pdfs.length === 1) await openStored(item);
      }
      await refreshLibrary();
      setSection('home');
      setStatus(`${pdfs.length} documento(s) importado(s) para este dispositivo.`);
    } catch (error) {
      console.error(error);
      setStatus('Não foi possível guardar o arquivo. Verifique o espaço disponível no navegador.');
    } finally { setLoading(false); }
  }, [openStored, refreshLibrary]);

  const printActive = useCallback(async (options: PrintOptions) => {
    if (!pdf || !active || printing) return;
    setPrinting(true);
    setStatus('Preparando impressão…');
    setPrintDialogOpen(false);
    try {
      await printPdfDocument(pdf, active.name, options, setStatus);
    } catch (error) {
      console.error(error);
      setStatus(error instanceof Error ? error.message : 'Não foi possível preparar a impressão.');
      setPrintDialogOpen(true);
    } finally {
      setPrinting(false);
    }
  }, [active, pdf, printing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p' && active && pdf) {
        event.preventDefault(); setPrintDialogOpen(true);
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
        event.preventDefault(); fileInputRef.current?.click();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault(); setShowSearch(true); setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (!typing && event.key === 'ArrowRight') setPage((p) => Math.min(pageCount, p + 1));
      else if (!typing && event.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1));
      else if (event.key === 'Escape') { setShowSearch(false); setHits([]); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pageCount, active, pdf]);

  const runSearch = useCallback(async () => {
    if (!pdf || !query.trim()) { setHits([]); return; }
    setSearching(true);
    const found: SearchHit[] = [];
    const term = query.trim().toLocaleLowerCase();
    try {
      for (let p = 1; p <= pdf.numPages; p += 1) {
        const text = await getPageText(pdf, p);
        const lower = text.toLocaleLowerCase();
        let count = 0; let index = 0;
        while ((index = lower.indexOf(term, index)) !== -1) { count += 1; index += term.length; }
        if (count) {
          const first = lower.indexOf(term);
          found.push({ page: p, count, excerpt: text.slice(Math.max(0, first - 75), Math.min(text.length, first + term.length + 105)) });
        }
      }
      setHits(found);
    } catch (error) { console.error(error); setStatus('Não foi possível pesquisar o texto deste documento.'); }
    finally { setSearching(false); }
  }, [pdf, query]);

  const filteredDocs = useMemo(() => {
    let items = documents;
    if (section === 'favorites') items = items.filter((item) => item.favorite);
    if (libraryFilter.trim()) items = items.filter((item) => item.name.toLowerCase().includes(libraryFilter.toLowerCase()));
    return items;
  }, [documents, section, libraryFilter]);

  const toggleFavorite = async (item: StoredPdf) => {
    await updatePdf({ ...item, favorite: !item.favorite });
    await refreshLibrary();
    if (active?.id === item.id) setActive({ ...active, favorite: !item.favorite });
  };

  const removeDocument = async (item: StoredPdf) => {
    if (!window.confirm(`Remover “${item.name}” da biblioteca local? O arquivo original no computador não será apagado.`)) return;
    await deletePdf(item.id);
    if (active?.id === item.id) { setActive(null); setPdf(null); }
    await refreshLibrary();
  };

  const downloadOriginal = () => {
    if (!active) return;
    const url = URL.createObjectURL(new Blob([active.data], { type: 'application/pdf' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = active.name; anchor.click();
    URL.revokeObjectURL(url);
  };

  const nav = (next: Section) => { setSection(next); setActive(null); setPdf(null); setHits([]); setQuery(''); };

  return (
    <div className={`app-shell ${dark ? 'reader-dark' : ''}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }} onDrop={(e) => { e.preventDefault(); setDragging(false); void importFiles(e.dataTransfer.files); }}>
      <input ref={fileInputRef} className="visually-hidden" type="file" accept="application/pdf,.pdf" multiple onChange={(e) => { if (e.target.files) void importFiles(e.target.files); e.target.value = ''; }} />
      {dragging && <div className="drop-overlay"><div className="drop-card"><Upload size={34}/><strong>Solte seus PDFs aqui</strong><span>Os arquivos serão guardados neste dispositivo.</span></div></div>}
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><img src="/logo-mark.png" alt="Papelaria Triunfo" /></div><div><strong>PDF Studio</strong><small>LEITOR E ORGANIZADOR</small></div></div>
        <button className="primary-button import-button" onClick={() => fileInputRef.current?.click()}><Plus size={17}/> Abrir PDF <span>Ctrl O</span></button>
        <div className="nav-label">BIBLIOTECA</div>
        <nav className="main-nav">
          <button className={section === 'home' ? 'active' : ''} onClick={() => nav('home')}><Home size={17}/> Início</button>
          <button className={section === 'recent' ? 'active' : ''} onClick={() => nav('recent')}><Clock3 size={17}/> Recentes</button>
          <button className={section === 'favorites' ? 'active' : ''} onClick={() => nav('favorites')}><Heart size={17}/> Favoritos</button>
        </nav>
        <div className="sidebar-spacer"/>
        <div className="privacy-card"><div><ShieldCheck size={16}/><strong>Seus PDFs são privados</strong></div><p>Os documentos são processados localmente. Nenhum upload automático.</p><span><CloudOff size={13}/> Modo local</span></div>
        <div className="sidebar-footer"><span className="avatar">PS</span><div><strong>Área local</strong><small>Sem conta necessária</small></div><MoreHorizontal size={17}/></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>PDF Studio</span><ChevronRight size={14}/><strong>{active?.name ?? (section === 'favorites' ? 'Favoritos' : section === 'recent' ? 'Recentes' : 'Sua biblioteca')}</strong></div>
          <div className="top-actions"><div className="local-status"><span/> Armazenamento local</div><button className="icon-button" title="Alternar tema" onClick={() => setDark((v) => !v)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button><button className="avatar small-avatar" title="Perfil local">PS</button></div>
        </header>

        {!active ? (
          <section className="library-view">
            <div className="welcome-row"><div><div className="eyebrow">SEU ESPAÇO DE DOCUMENTOS</div><h1>{section === 'favorites' ? 'Seus favoritos' : section === 'recent' ? 'Documentos recentes' : 'Tudo pronto para ler.'}</h1><p>Abra, organize e leia seus documentos em um só lugar.</p></div><button className="primary-button" onClick={() => fileInputRef.current?.click()}><FilePlus2 size={17}/> Importar documento</button></div>
            {section === 'home' && <div className="feature-strip"><div className="feature-icon"><ShieldCheck size={21}/></div><div><strong>Privacidade desde a primeira página</strong><p>Seus PDFs permanecem no navegador deste dispositivo. Você decide quando compartilhar ou exportar.</p></div><span className="feature-tag">LOCAL-FIRST</span></div>}
            <div className="library-toolbar"><div className="section-heading"><h2>{section === 'favorites' ? 'Favoritos' : section === 'recent' ? 'Últimos acessados' : 'Sua biblioteca'}</h2><span>{filteredDocs.length} {filteredDocs.length === 1 ? 'documento' : 'documentos'}</span></div><div className="library-controls"><div className="search-box"><Search size={16}/><input placeholder="Buscar documentos..." value={libraryFilter} onChange={(e) => setLibraryFilter(e.target.value)}/></div><button className="icon-button bordered" title="Importar PDF" onClick={() => fileInputRef.current?.click()}><Upload size={16}/></button></div></div>
            {filteredDocs.length ? <div className="document-grid">{filteredDocs.map((item) => <article className="document-card" key={item.id}><button className="document-open" onClick={() => void openStored(item)}><div className="pdf-cover"><div className="pdf-sheet"><FileText size={30}/><span>PDF</span><i/><i/><i/></div></div><div className="document-meta"><strong title={item.name}>{item.name}</strong><span>{formatBytes(item.size)} · {new Date(item.lastOpenedAt).toLocaleDateString('pt-BR')}</span></div></button><div className="document-actions"><button title={item.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'} onClick={() => void toggleFavorite(item)} className={item.favorite ? 'favorited' : ''}><Star size={15} fill={item.favorite ? 'currentColor' : 'none'}/></button><button title="Remover da biblioteca" onClick={() => void removeDocument(item)}><MoreHorizontal size={17}/></button></div></article>)}</div> : <div className="empty-library"><div className="empty-icon"><FolderOpen size={28}/></div><h3>{libraryFilter ? 'Nenhum documento encontrado' : section === 'favorites' ? 'Ainda não há favoritos' : 'Sua biblioteca está vazia'}</h3><p>{libraryFilter ? 'Tente outro termo de busca.' : 'Importe um PDF para começar. Seus documentos ficarão disponíveis aqui neste dispositivo.'}</p><button className="primary-button" onClick={() => fileInputRef.current?.click()}><Plus size={17}/> Abrir primeiro PDF</button><small>PDF · Armazenamento local · Sem cadastro</small></div>}
            <div className="status-line"><span className="status-dot"/>{status}</div>
          </section>
        ) : (
          <section className="reader-view">
            <div className="reader-toolbar"><div className="reader-file"><button className="icon-button" title="Voltar à biblioteca" onClick={() => { setActive(null); setPdf(null); }}><ChevronLeft size={18}/></button><div className="file-badge"><FileText size={17}/></div><div className="reader-file-title"><strong title={active.name}>{active.name}</strong><small>{pageCount} páginas · {formatBytes(active.size)}</small></div><button className={`icon-button ${active.favorite ? 'is-favorite' : ''}`} title="Favoritar" onClick={() => void toggleFavorite(active)}><Star size={16} fill={active.favorite ? 'currentColor' : 'none'}/></button></div>
              <div className="reader-tools"><button className="tool-button print-button" title="Configurar impressão (Ctrl+P)" onClick={() => setPrintDialogOpen(true)} disabled={printing}><Printer size={16}/><span>Imprimir</span></button><button className={`tool-button ${showSearch ? 'selected' : ''}`} onClick={() => { setShowSearch((v) => !v); setTimeout(() => searchInputRef.current?.focus(), 0); }}><Search size={16}/><span>Pesquisar</span></button><div className="tool-divider"/><button className="icon-button" title="Diminuir zoom" onClick={() => setScale((v) => Math.max(.4, +(v - .1).toFixed(2)))}><ZoomOut size={17}/></button><span className="zoom-value">{Math.round(scale * 100)}%</span><button className="icon-button" title="Aumentar zoom" onClick={() => setScale((v) => Math.min(2.5, +(v + .1).toFixed(2)))}><ZoomIn size={17}/></button><button className="icon-button" title="Girar página" onClick={() => setRotation((v) => (v + 90) % 360)}><RotateCw size={16}/></button><button className="icon-button" title="Tela cheia" onClick={() => void document.documentElement.requestFullscreen?.()}><Maximize2 size={16}/></button><button className="icon-button" title="Baixar original" onClick={downloadOriginal}><Download size={17}/></button></div>
            </div>
            {showSearch && <div className="find-panel"><Search size={17}/><input ref={searchInputRef} placeholder="Pesquisar neste documento..." value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void runSearch(); }}/><button className="find-submit" onClick={() => void runSearch()} disabled={searching || !query.trim()}>{searching ? 'Pesquisando…' : 'Buscar'}</button><button className="icon-button" title="Fechar pesquisa" onClick={() => { setShowSearch(false); setHits([]); setQuery(''); }}><X size={16}/></button></div>}
            {hits.length > 0 && <div className="search-results">{hits.map((hit) => <button key={hit.page} onClick={() => setPage(hit.page)}><span>Página {hit.page}</span><small>{hit.count} ocorrência(s) · {hit.excerpt}</small></button>)}</div>}
            <div className="reader-workspace">
              {showThumbs && <aside className="thumb-rail"><div className="thumb-header">PÁGINAS <span>{pageCount}</span></div><div className="thumb-list">{Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => <PageThumbnail key={`${active.id}-${p}`} doc={pdf!} pageNumber={p} selected={page === p} onSelect={setPage}/>)}</div></aside>}
              <div className="page-stage"><div className="page-stage-top"><button className="subtle-button" onClick={() => setShowThumbs((v) => !v)}>{showThumbs ? <PanelLeftClose size={15}/> : <PanelLeftOpen size={15}/>} Miniaturas</button><span>{status}</span></div><div className="page-scroll"><div className="canvas-frame"><canvas ref={canvasRef}/></div></div><div className="page-controls"><button className="icon-button bordered" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))}><ChevronLeft size={17}/></button><span>Página <strong>{page}</strong> de {pageCount}</span><button className="icon-button bordered" disabled={page >= pageCount} onClick={() => setPage((v) => Math.min(pageCount, v + 1))}><ChevronRight size={17}/></button><span className="control-separator"/><button className="icon-button bordered" title="Diminuir zoom" onClick={() => setScale((v) => Math.max(.4, +(v - .1).toFixed(2)))}><Minus size={15}/></button><span>{Math.round(scale * 100)}%</span><button className="icon-button bordered" title="Aumentar zoom" onClick={() => setScale((v) => Math.min(2.5, +(v + .1).toFixed(2)))}><Plus size={15}/></button></div></div>
            </div>
          </section>
        )}
      </main>
      {active && pdf && <PrintDialog
        open={printDialogOpen}
        pdf={pdf}
        filename={active.name}
        pageCount={pageCount}
        currentPage={page}
        printing={printing}
        onClose={() => setPrintDialogOpen(false)}
        onPrint={(options) => void printActive(options)}
      />}
      {loading && <div className="loading-indicator"><div className="spinner"/> Preparando documento…</div>}
    </div>
  );
}

export default App;