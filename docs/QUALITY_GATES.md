# Critérios de qualidade e testes de aceitação

Não declararemos o leitor "mais rápido" ou "mais estável" sem medições reproduzíveis. Estes gates serão usados antes de marcar cada fase como concluída.

## Leitura

- Abrir PDFs válidos de uma página, centenas de páginas e documentos com imagens grandes.
- Mostrar erro recuperável em PDFs corrompidos, protegidos por senha ou que excedam limites do navegador.
- Trocar de página rapidamente sem deixar tarefas antigas desenharem sobre a página atual.
- Renderizar miniaturas sob demanda; não criar centenas de canvases pesados antecipadamente.
- Pesquisar PDFs textuais e explicar quando um escaneamento não contém camada de texto pesquisável.

## Integridade e recuperação

- Importar o arquivo e comparar o tamanho/bytes baixados com o original.
- Fechar e reabrir a aba; documento salvo na biblioteca deve continuar disponível enquanto os dados do site forem preservados.
- Simular quota cheia e reportar o problema sem remover itens existentes.
- Toda ferramenta futura que altere o conteúdo deve produzir uma cópia, validar a cópia e só então oferecê-la para download.
- Testar desfazer/refazer e recuperação após interrupção antes de liberar edição persistente.

## Privacidade

- Inspecionar requisições de rede durante importação, abertura, renderização e pesquisa: nenhum conteúdo ou trecho de PDF pode ser enviado.
- Nenhum arquivo, nome de documento ou texto integral em telemetria/logs.
- Qualquer recurso de nuvem futuro exige ação explícita, descrição do conteúdo enviado e consentimento específico.

## Experiência e acessibilidade

- Todas as ações principais acessíveis por teclado.
- Foco visível e ordem de tabulação coerente.
- Mensagens de erro sem códigos opacos e com ação de recuperação.
- Layout utilizável em desktop, tablet e celular.
- Contraste e leitores de tela revisados antes da versão pública.

## Desempenho — benchmark a estabelecer

Registrar hardware/OS, navegador, tamanho do arquivo, quantidade de páginas, memória máxima, tempo até primeira página, tempo de navegação e tempo de pesquisa. Comparar versões do PDF Studio no mesmo corpus e no mesmo dispositivo. Metas numéricas só devem ser publicadas depois de coletar uma linha de base confiável.
