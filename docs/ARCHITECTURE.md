# Arquitetura técnica

## Visão geral

```text
React UI
  ├── Biblioteca e navegação
  ├── Leitor (canvas, miniaturas, pesquisa)
  ├── Ferramentas de documento (futuro)
  └── Estado de sessão
       │
       ├── PDF.js worker — renderização e extração de texto
       ├── IndexedDB — PDFs importados e metadados locais
       └── Export/download — cópia explícita para o usuário

GitHub (código + CI) ──> Vercel (preview por PR / produção em main)
```

## Camadas

- `src/App.tsx`: composição da experiência inicial; deverá ser dividido em componentes/rotas conforme o MVP crescer.
- `src/lib/pdf.ts`: adaptador isolado para PDF.js. Centraliza renderização e extração para facilitar testes e futura troca/expansão do motor.
- `src/lib/db.ts`: persistência IndexedDB. Não deve misturar armazenamento local com conta/nuvem.
- `src/styles.css`: tokens visuais e layout.

## Decisões técnicas

### PDF.js

Renderização e extração de texto acontecem no cliente. O worker evita bloquear a thread principal com o processamento do PDF. O MVP renderiza a página ativa por demanda; miniaturas são geradas conforme entram na área visível.

### IndexedDB

O protótipo guarda bytes do PDF e metadados localmente. A aplicação precisa comunicar que a biblioteca depende do armazenamento do navegador, sujeito a quota e limpeza de dados. Uma evolução deve oferecer exportação/backup e tratamento explícito de `QuotaExceededError`.

### Vercel e GitHub

Vercel entrega a aplicação web gerada pelo Vite. GitHub é a fonte de verdade. GitHub Actions executa typecheck e build em pull requests e pushes para `main`; Vercel criará previews e publicará a branch de produção depois que a conexão de GitHub estiver autorizada.

## Próximas separações recomendadas

```text
src/
  app/                # rotas e providers
  components/         # UI reutilizável
  features/
    library/          # importação, recentes, favoritos
    reader/           # canvas, navegação, busca, miniaturas
    annotations/      # camada de anotações e undo/redo
    pages/            # operações de páginas
    forms/            # formulários e assinatura
  services/
    pdf-engine/        # adaptador PDF.js
    storage/           # IndexedDB e export/backup
    recovery/          # snapshots e autosave
  workers/             # OCR e tarefas pesadas
  test/                # fixtures e testes de regressão
```

## Segurança e privacidade

- Nunca registrar texto integral, nomes de arquivos ou bytes em logs de produção.
- Nunca fazer upload silencioso.
- Tratar conteúdo de PDFs como não confiável; não executar conteúdo ativo.
- Isolar futuras chamadas remotas e exibir claramente o que será enviado, para qual finalidade e por quanto tempo.
- Fazer revisão de dependências e atualizações de segurança.
