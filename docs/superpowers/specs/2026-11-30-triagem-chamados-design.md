# Triagem de chamados: desenho

Automação de suporte no n8n para o módulo Automação de Processos e Workflows. O workflow recebe um chamado, classifica com um LLM, grava no Postgres e avisa o time no Slack quando a prioridade pede ação.

## Objetivo

Entregar um case de portfólio com execução estável na apresentação.

- Documento teórico.
- Workflow funcional no n8n e `README.md`.
- Vídeo de até 4 minutos, publicado fora do repositório.

## Stack

| Papel | Ferramenta |
|---|---|
| Entrada | Formulário nativo do n8n |
| Orquestração | n8n self-hosted com Docker Compose, em `http://localhost:5678` |
| Persistência | Postgres local, schema `triage`, tabela `tickets` |
| IA na construção e entrega | Google Gemini Chat Model, modelo `gemini-2.5-flash`, faixa gratuita do AI Studio |
| Aviso interno | Slack, nó nativo do n8n, credencial `Slack account`, um canal privado (nome em `SLACK_CHANNEL`) |
| Erro fora dos ramos | Workflow separado com Error Trigger |

O store anterior era Airtable. Ele foi substituído por Postgres porque a entrega desta turma usa Postgres como banco do chamado.

O Google AI Plus não paga a Gemini API usada pelo n8n. A construção, os testes e o JSON exportado usam a chave gratuita do AI Studio em poucas execuções. Antes do vídeo, o autor poderá selecionar um modelo pago do Gemini no mesmo nó e credencial para reduzir o risco de HTTP 429.

## Fora deste projeto

Agente com ferramentas, memória de conversa, base vetorial, automação interna do Airtable, Gmail, Tally, Discord, túnel e o roteiro do vídeo dentro do repositório.

## Formulário

Caminho: `/form/ticket`. Autenticação: nenhuma. Resposta: quando o workflow termina.

Rótulos em português. Nomes de campo em inglês.

| Label | Field name | Tipo | Obrigatório |
|---|---|---|---|
| Nome | `name` | texto | sim |
| E-mail | `email` | e-mail | sim |
| Assunto | `subject` | texto | sim |
| Mensagem | `message` | textarea | sim |

Título: `Abertura de chamado`. Descrição: `Descreva o problema. A triagem classifica e encaminha sozinha.` Botão: `Enviar chamado`. Visual padrão do n8n, com o rodapé de atribuição visível.

Cada ramo exclusivo termina num nó Form Ending. A tela de conclusão mostra o protocolo e o `Status`.

## Contrato da IA

Uma chamada. Basic LLM Chain, com Structured Output Parser. O workflow usa o Google Gemini Chat Model `gemini-2.5-flash`. Para o vídeo, somente o modelo poderá mudar para uma opção paga do Gemini. Nó, credencial, prompt, schema e o resto do fluxo permanecem iguais.

O texto livre (`summary`, `draft_reply`) sai em português. Chaves e enums saem em inglês.

```json
{
  "category": "access",
  "priority": "high",
  "sentiment": "negative",
  "summary": "texto curto em português",
  "responsible_team": "support",
  "draft_reply": "resposta em português",
  "confidence": 0.82
}
```

| Campo | Valores |
|---|---|
| `category` | `access`, `billing`, `order`, `technical`, `other` |
| `priority` | `high`, `medium`, `low` |
| `sentiment` | `positive`, `neutral`, `negative` |
| `responsible_team` | `access`, `billing`, `sales`, `support` |
| `confidence` | número de 0 a 1 |

`summary` e `draft_reply` são texto. O parser rejeita JSON fora desse formato.

## Regras

Um chamado segue um único ramo.

- Falta `name`, `email`, `subject` ou `message`: grava `Incomplete` e não chama a IA.
- `confidence` abaixo de 0.6, ou `category` igual a `other`: grava `Manual_Review` e não avisa o Slack.
- `priority` `high`: grava `Urgent` e envia Slack com o prefixo `URGENT`.
- `priority` `medium`: grava `Routed` e envia Slack citando `responsible_team`.
- `priority` `low`: grava `Queued` e não envia Slack.
- Falha da IA, HTTP 429 ou JSON inválido: segue o fluxo, grava `Error` e preenche `Error_Detail`.
- Falha do Slack depois do registro: o registro permanece. A execução mostra o erro do nó Slack.
- Falha do Postgres, ou qualquer erro que derrube a execução: o workflow `error-handler` posta no Slack o id da execução e a mensagem de erro.

## Postgres

Uma inserção por execução. Sem busca de duplicata e sem update posterior.

Schema `triage`. Tabela `tickets`.

| Campo | Tipo | Origem |
|---|---|---|
| `protocol` | `TEXT` | `SUP-` + id da execução |
| `execution_id` | `TEXT` | n8n |
| `name` | `TEXT` | formulário |
| `email` | `TEXT` | formulário |
| `subject` | `TEXT` | formulário |
| `message` | `TEXT` | formulário |
| `category` | `TEXT` com `CHECK` | IA |
| `priority` | `TEXT` com `CHECK` | IA |
| `sentiment` | `TEXT` com `CHECK` | IA |
| `summary` | `TEXT` | IA |
| `responsible_team` | `TEXT` com `CHECK` | IA |
| `draft_reply` | `TEXT` | IA |
| `confidence` | `NUMERIC` | IA |
| `status` | `TEXT` com `CHECK` | regra do fluxo |
| `error_detail` | `TEXT` | falha, quando houver |
| `created_at` | `TIMESTAMPTZ DEFAULT NOW()` | Postgres |

`status`: `Incomplete`, `Manual_Review`, `Urgent`, `Routed`, `Queued`, `Error`.

Views: `triage.urgent`, `triage.manual_review`, `triage.queue`, `triage.errors`.

A persistência usa o nó nativo do Postgres com a credencial `Postgres account`, sem segredo no JSON exportado.

## Slack

O usuário pediu o nó nativo do Slack, não o HTTP Request. O bot token (`xoxb-...`) fica na credencial `Slack account` do n8n, com escopo `chat:write`. O nome do canal é lido de `SLACK_CHANNEL` via `={{ $env.SLACK_CHANNEL }}` em modo `name`. Um único canal privado (`triagem-chamados`) para toda a triagem. O bot do projeto precisa ser convidado nele.

A mensagem leva `Protocol`, `Priority`, `Responsible_Team`, `Summary` e `Execution ID`. Prioridade alta começa com `URGENT`. Prioridade média nomeia o time. O texto da mensagem é português. A mensagem não leva `Email` nem o texto integral de `Message`.

Postgres e Slack são os sistemas externos usados nesta entrega. O Gemini cumpre a etapa obrigatória de IA e não entra nessa conta.

## Workflow principal

Nome: `ticket-triage`.

1. Form Trigger.
2. Edit Fields: normaliza a entrada, monta `Protocol` com a expressão `SUP-{{ $execution.id }}` e guarda `Execution_Id`.
3. IF dos campos obrigatórios.
4. Ramo falso: Postgres com `status` `Incomplete`, depois Form Ending.
5. Ramo verdadeiro: Basic LLM Chain. A saída de erro não entra no IF de confiança.
6. IF de `confidence` menor que 0.6 ou `category` `other`.
7. Ramo de revisão: Postgres `Manual_Review`, Form Ending, sem Slack.
8. Switch em `priority`: `high`, `medium`, `low`.
9. Cada saída do Switch grava no Postgres com o `status` da regra. `high` e `medium` chamam o Slack. `low` não chama.
10. Form Ending em cada ramo exclusivo.

O ramo de falha da IA grava `Error` e também termina em Form Ending. A tela diz que o chamado foi registrado para revisão técnica e mostra o protocolo.

## Workflow de erro

Nome: `error-handler`. Começa no Error Trigger. Envia ao Slack o nome do workflow, o id da execução e a mensagem de erro. O workflow principal aponta para este nas configurações de erro.

## Dados pessoais

O prompt recebe `name`, `subject` e `message`. O e-mail fica só no Postgres. O Slack recebe protocolo, prioridade, time, resumo e o id da execução.

Cada envio do formulário é uma execução independente. Uma falha não impede o chamado seguinte. O limite prático desta versão é a máquina local que hospeda n8n, Postgres e Redis.

## Credenciais

Ficam no cofre do n8n e no `.env` local. O repositório só tem `.env.example`, com placeholders:

- `N8N_HOST`
- `N8N_PORT`
- `N8N_PROTOCOL`
- `WEBHOOK_URL`
- `N8N_ENCRYPTION_KEY`
- `GEMINI_API_KEY`
- `SLACK_CHANNEL`
- `SLACK_BOT_TOKEN`

O JSON exportado referencia credenciais pelo nome. Não contém chave, token, bot token Slack (`xoxb-...`) nem URL de webhook.

## Testes

| Cenário | Entrada | Esperado |
|---|---|---|
| Urgente | Cobrança bloqueada, cliente irritado | `Urgent`, Slack com `URGENT`, protocolo na conclusão |
| Encaminhado | Dúvida sobre o status de um pedido | `Routed`, Slack com o time |
| Fila | Elogio ou sugestão simples | `Queued`, sem Slack |
| Incompleto | Mensagem vazia | `Incomplete`, sem chamada de IA |
| Revisão | Texto vago: "preciso de ajuda" | `Manual_Review`, sem Slack |
| IA fora | Credencial inválida | `Error` e `Error_Detail` |

Os seis cenários usam o Google Gemini Chat Model `gemini-2.5-flash`. O cenário de IA fora usa uma chave inválida e, ao terminar, a chave válida volta para a credencial. Prints e JSON exportado saem dessa passada. Antes do vídeo, o autor poderá selecionar um modelo pago do Gemini no mesmo nó e credencial para reduzir o risco de HTTP 429.

## Repositório

| Caminho | Função |
|---|---|
| `README.md` | Como executar, um diagrama de sequência, prints |
| `docker-compose.yml` | Sobe o n8n |
| `.env.example` | Nomes das variáveis, sem segredo |
| `.gitignore` | Ignora `.env` e dados locais do n8n |
| `n8n/ticket-triage.json` | Workflow principal com o Google Gemini Chat Model |
| `n8n/error-handler.json` | Workflow de erro |
| `n8n/SETUP-WORKFLOW.md` | Credenciais, formulário e publicação |
| `configs/postgres-schema.sql` | Schema da persistência |
| `configs/triage-prompt.md` | Prompt e contrato |
| `configs/form.md` | Campos do formulário |
| `docs/decisoes-stack.md` | Decisão, motivo e valor |
| `docs/parte-teorica.html` | Fonte da parte teórica |
| `docs/Arquitetura-Triagem-Chamados.pdf` | PDF entregue a partir do HTML |
| `docs/images/print-*.png` | Evidências |

O README não carrega a argumentação acadêmica. A parte teórica cobre problema, fluxo manual, arquitetura, sistemas, função da IA, erros, credenciais e a operação local com Postgres. O fluxo manual cita formulário, e-mail e outros canais. A versão entregue automatiza o formulário, que é o canal demonstrável ao vivo. `docs/decisoes-stack.md` registra cada escolha abaixo.

Prints obrigatórios em `docs/images/`:

- `print-form.png`, formulário preenchido
- `print-n8n-workflow.png`, canvas do workflow
- `print-n8n-execucao.png`, execução com a saída da Chain
- `print-airtable-ticket.png`, nome legado para o print do registro persistido
- `print-slack-urgent.png`, mensagem `URGENT`
- `print-erro.png`, registro `Error` ou o alerta do error handler

## Vídeo

Até 4 minutos, publicado no YouTube (público ou não listado), Loom ou Google Drive. O link precisa abrir numa janela anônima. O arquivo do vídeo não entra no repositório.

A gravação mostra, nesta ordem: o problema, o canvas, uma execução completa do cenário urgente (formulário, execução, Postgres e Slack), o nó do Gemini com o JSON, o ramo de erro já executado e o registro final. Os outros status aparecem nas views do Postgres, sem repetir os seis testes ao vivo.

## Decisões

| Escolha | Motivo | Valor |
|---|---|---|
| Triagem de chamados | O enunciado descreve recebimento, classificação, encaminhamento e histórico | O case cabe num vídeo de 4 minutos |
| Formulário n8n | Abre em localhost, sem túnel. O Tally exige resposta em 10 segundos e pode duplicar o registro | A apresentação não depende de um serviço extra |
| Postgres local (`triage.tickets`) | A turma usa Postgres e o nó nativo do n8n grava direto na tabela | Persistência aderente à entrega atual, sem depender do Airtable |
| Chain com parser, sem Agent | Cada chamado é independente e o modelo não escolhe ferramenta | Uma chamada, JSON estável, custo baixo |
| Gemini em todo o projeto | O `gemini-2.5-flash` gratuito fica no JSON e nos testes. Para o vídeo, o autor poderá selecionar um modelo pago do Gemini no mesmo nó e credencial | Evita reconfigurar a cadeia, o prompt e o parser |
| Campos em inglês, texto livre em português | Convenção do projeto anterior | O contrato é estável e a demo continua em português |
| Slack via nó nativo do n8n | É o alerta interno da equipe. A credencial `Slack account`, com o bot token somente no cofre do n8n, usa um único canal lido de `SLACK_CHANNEL` | A mensagem nomeia a equipe responsável e o JSON exportado continua sem token |
| `draft_reply` fica no Postgres | Gmail no Docker exige app OAuth | O resultado da IA fica visível sem um ponto frágil na apresentação |
| Error Trigger separado | Cobre a falha que impede gravar no Postgres | Nenhum erro some sem rastro |

## Critério de pronto

- Os seis testes passam no n8n local.
- O JSON exportado usa o Google Gemini Chat Model `gemini-2.5-flash`.
- O Postgres mostra os seis status.
- O Slack recebe `URGENT`, o aviso de prioridade média e o alerta do error handler.
- README, schema, prompt, setup, parte teórica e o PDF existem nos caminhos desta spec.
- Nenhuma chave aparece no repositório.
- Os seis prints existem e o vídeo cobre execução, IA, erro e resultado final.
