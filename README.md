# PDF Studio

Leitor de PDF local-first, independente do catálogo da Papelaria Triunfo. O projeto prioriza leitura rápida, privacidade, estabilidade e ferramentas organizadas.

## Estado atual

Protótipo inicial com importação de PDFs, biblioteca local em IndexedDB, renderização por PDF.js, navegação, miniaturas, zoom, rotação, pesquisa textual, favoritos e download do original.

Ainda não inclui edição do conteúdo, anotações persistentes, OCR, assinatura digital certificada, mesclagem/divisão, sincronização ou IA.

## Requisitos

- Node.js 22.12+
- npm 10+

## Desenvolvimento

```bash
npm install
npm run dev
```

## Validação

```bash
npm run typecheck
npm run build
```

## Arquitetura

- React + TypeScript + Vite
- PDF.js para renderização e extração de texto
- IndexedDB para persistência local
- GitHub Actions para CI
- Vercel para preview e hospedagem

Os PDFs são processados localmente pelo navegador e não são enviados a uma API. A biblioteca local pertence ao perfil do navegador/dispositivo; limpar os dados do navegador pode remover os arquivos armazenados.

## Princípios de engenharia

1. Não sobrescrever originais silenciosamente.
2. Operações destrutivas devem trabalhar em cópias e pedir confirmação.
3. Alterações futuras precisam de undo/redo e recuperação após falhas.
4. Processar páginas sob demanda.
5. Upload para nuvem sempre explícito e opcional.
6. A leitura básica não pode depender de cadastro ou assinatura.
