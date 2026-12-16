# Reclamações observadas → requisitos de produto

Este documento traduz padrões reportados em avaliações e fóruns do Acrobat/Reader em medidas de engenharia. Reclamações são relatos de usuários e não comprovam, isoladamente, a frequência universal de um defeito.

| Padrão reportado | Resposta de projeto | Como validar |
|---|---|---|
| Lentidão, travamento e consumo alto em documentos grandes | Renderizar por demanda, worker, cancelar trabalho obsoleto e limitar concorrência | Corpus de PDFs grandes; medir memória, tempo para primeira página e rolagem |
| Perda de alterações ou arquivo salvo vazio | Preservar original, salvar em cópia, snapshots, recuperação e validação pós-gravação | Testes de falha, reload, interrupção e comparação de hashes/estrutura |
| Interface confusa e excesso de painéis | Leitura como tela principal; ferramentas agrupadas e barra configurável | Teste de usabilidade com tarefas e tempo de conclusão |
| Recursos básicos bloqueados e upsell intrusivo | Leitura, busca e navegação gratuitas; limites e preço visíveis antes de contratar | Testes de fluxo sem login; auditoria de paywall e avisos |
| Dúvidas sobre cobrança/cancelamento | Preço, renovação, período e cancelamento claros; confirmação e histórico | Teste de jornada de compra/cancelamento e auditoria de comunicação |
| Login/nuvem obrigatórios para abrir arquivo local | Abertura local sem conta e sincronização opt-in | Teste offline e inspeção de rede para garantir ausência de upload |

## Princípio

Não prometer que o PDF Studio será "melhor" sem benchmarks. Cada promessa deverá virar um critério reproduzível de aceite e uma regressão automatizada.
