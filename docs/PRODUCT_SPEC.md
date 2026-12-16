# PDF Studio — Especificação do produto

## Visão

Construir um ambiente de documentos PDF para Windows e navegador, começando por uma aplicação web responsiva. O produto deve reduzir atritos de leitura, proteger o original e oferecer ferramentas progressivamente sem impor cadastro, nuvem ou assinatura para leitura básica.

## Princípios não negociáveis

- Leitura local sem conta obrigatória.
- Nenhum envio de documento para a nuvem sem ação e consentimento explícitos.
- Estado de salvamento sempre visível.
- Operações sobre documentos com cópia de segurança, undo/redo e recuperação.
- A interface deve priorizar a página e o contexto de leitura.
- Sem anúncios, upsell intrusivo ou telas de login bloqueando funções básicas.
- Acessibilidade por teclado, leitores de tela, contraste e zoom.

## Personas e cenários

1. Estudante: abre apostilas grandes, pesquisa termos, marca trechos e retorna à última página.
2. Profissional de escritório: revisa contratos e relatórios, comenta, assina e compara versões.
3. Usuário ocasional: abre um PDF recebido, preenche um formulário e baixa uma cópia.
4. Usuário de documentos digitalizados: usa OCR para encontrar texto em escaneamentos.

## Escopo por fases

### MVP — Leitura confiável
- Biblioteca local, importar/arrastar/soltar, recentes e favoritos.
- Renderização sob demanda, miniaturas, navegação, zoom, rotação, pesquisa de texto.
- Download do original, atalhos, modo claro/escuro.
- Erros compreensíveis para arquivos corrompidos, protegidos ou sem texto pesquisável.

### V1 — Anotações e recuperação
- Destaque, sublinhado, tachado, comentários, caneta e formas.
- Persistência incremental de anotações em camada separada.
- Undo/redo e snapshots de recuperação.
- Preenchimento de formulários e assinaturas simples claramente diferenciadas de assinatura digital certificada.

### V2 — Organização e edição
- Reordenar, girar, extrair, inserir, dividir e mesclar páginas.
- Compressão com estimativa prévia de qualidade/tamanho.
- Marca d'água, senha e permissões, com avisos sobre limites de segurança.
- Exportar cópia; nunca substituir original por padrão.

### V3 — Digitalização e produtividade
- OCR em worker local quando possível, com opção de processamento remoto explicitamente autorizada.
- Conversão para formatos editáveis com aviso de que a formatação pode variar.
- Comparação de documentos e extração estruturada.
- Leitura em voz alta e recursos de acessibilidade.

### V4 — Sincronização e Pro
- Sincronização criptografada opcional, com escolha de pastas/documentos.
- Compartilhamento com permissões explícitas e expiração opcional.
- Recursos avançados com preço transparente, cancelamento simples e sem bloqueio de arquivos próprios.

## Requisitos não funcionais

- Virtualização/carregamento sob demanda de páginas e miniaturas.
- Evitar renderização concorrente ilimitada; cancelar tarefas obsoletas.
- Não armazenar conteúdo PDF em logs ou telemetria.
- Criptografia em trânsito em qualquer serviço remoto; criptografia em repouso e gestão de chaves no design de sincronização.
- Backup antes de modificações destrutivas.
- Testes com PDFs pequenos, grandes, escaneados, com fontes incorporadas, formulários, rotação e senha.
- Testes de recuperação para fechar aba, recarregar, falha de renderização e quota IndexedDB excedida.
- Metas de desempenho serão definidas com corpus real e hardware de referência, sem prometer números sem medição.

## Fora do MVP

- Edição semântica do texto original.
- Assinatura digital ICP-Brasil ou certificação equivalente.
- Colaboração em tempo real.
- Upload automático, login obrigatório, anúncios.
