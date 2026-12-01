# Triagem inteligente de chamados

Automação de suporte criada no n8n para receber chamados, classificá-los com IA, registrar o histórico no Postgres e avisar o time responsável no Slack. A entrega usa o Google Gemini Chat Model `gemini-2.5-flash`.

## Sumário

- [Fluxo](#fluxo)
- [O que tem aqui](#o-que-tem-aqui)
- [Pré-requisitos](#pré-requisitos)
- [Como rodar](#como-rodar)
- [Testes](#testes)
- [Evidências](#evidências)

## Fluxo

```mermaid
sequenceDiagram
    actor Solicitante
    participant Form as Formulário n8n
    participant N8N as n8n
    participant Sent as Sentiment Analysis
    participant Cat as Text Classifier
    participant Chain as Basic LLM Chain
    participant DB as Postgres
    participant Chat as Slack

    Solicitante->>Form: Envia o chamado
    Form->>N8N: Inicia uma execução
    alt Dados incompletos
        N8N->>DB: Registra Incomplete
    else Dados completos
        N8N->>Sent: subject e message
        Sent-->>N8N: sentiment
        N8N->>Cat: subject e message
        Cat-->>N8N: category e confidence
        N8N->>Chain: name, subject e message
        Chain-->>N8N: priority, summary, team e draft_reply
        N8N->>DB: Registra o chamado e o status
        opt Prioridade high ou medium
            N8N->>Chat: Avisa o canal
        end
    end
    N8N-->>Solicitante: Mostra protocolo e status
```

O formulário fica em `/form/ticket`. Cada envio cria uma execução independente.

## O que tem aqui

| Caminho | Conteúdo |
|---|---|
| `docker-compose.yml` | Ambiente local do n8n |
| `.env.example` | Nomes das variáveis, sem segredos |
| `n8n/ticket-triage.json` | Workflow principal |
| `n8n/error-handler.json` | Workflow separado para falhas de execução |
| `n8n/SETUP-WORKFLOW.md` | Configuração das credenciais e publicação |
| `configs/` | Contratos do formulário, prompt e schema SQL |
| `docs/decisoes-stack.md` | Registro das decisões técnicas |
| `docs/parte-teorica.html` | Parte teórica da entrega |

## Pré-requisitos

- Docker Desktop com Docker Compose
- Conta e API key do Google AI Studio com acesso ao `gemini-2.5-flash`
- Workspace do Slack com permissão para instalar um bot e um canal privado (`triagem-chamados`) para o alerta, com o bot do projeto convidado

## Como rodar

Siga o guia [n8n/SETUP-WORKFLOW.md](n8n/SETUP-WORKFLOW.md). O `n8n` é o editor em `http://localhost:5678`, o `n8n-worker` executa a fila com `command: worker`, o `redis` sustenta a fila e o `postgres` guarda tanto o banco interno do n8n quanto os tickets em `triage.tickets`.

Ao abrir `http://localhost:5678` pela primeira vez, crie o owner local na tela inicial do editor. Depois disso, cadastre as credenciais `Gemini account`, `Postgres account` e `Slack account` no próprio editor.

No compose desta entrega, os ports publicados são:

- `5678:5678` para o editor do n8n
- `5679:5678` para o `n8n-worker`
- `5432:5432` para o Postgres
- `6379:6379` para o Redis

Todos os serviços usam `restart: always`. O editor monta `./n8n-data:/home/node/.n8n`, enquanto o worker não monta dados locais do n8n. O `OFFLOAD_MANUAL_EXECUTIONS_TO_WORKERS=true` fica nos dois serviços para que a execução manual iniciada no editor seja enviada ao worker. A rede do compose se chama `unifecaf-ticket-triage` para marcar que esta pilha pertence ao projeto acadêmico da UniFECAF sem colidir com outros composes da UniFECAF. Os ports ficam sem aspas, no mesmo estilo do arquivo da aula. As variáveis `N8N_HOST`, `N8N_PORT`, `N8N_PROTOCOL` e `WEBHOOK_URL` vivem no `.env`. Os `POSTGRES_*` ficam só no `docker-compose.yml`. `N8N_ENCRYPTION_KEY` também fica no `.env`, compartilhada por editor e worker para que ambos leiam as credenciais do cofre do n8n.

Os tickets ficam no schema `triage`, tabela `tickets`, no mesmo serviço Postgres do compose. O banco do editor do n8n continua sendo esse mesmo Postgres, separado dos tickets pelo schema dedicado.

O raciocínio das escolhas está em [docs/decisoes-stack.md](docs/decisoes-stack.md) e em [docs/parte-teorica.html](docs/parte-teorica.html). O README fica no como rodar.

## Testes

| Cenário | Entrada | Resultado esperado |
|---|---|---|
| Urgente | Cobrança bloqueada, cliente irritado | `Urgent`, Slack com `URGENT` e protocolo na conclusão |
| Encaminhado | Dúvida sobre o status de um pedido | `Routed`, Slack com o time responsável |
| Fila | Sugestão simples e sem pressa, por exemplo exportar o histórico de pedidos em PDF | `Queued`, sem Slack |
| Incompleto | Preencher Nome, um e-mail válido e Assunto, e colocar somente espaços na Mensagem | `Incomplete`, sem chamada de IA |
| Revisão | Texto vago: "preciso de ajuda" | `Manual_Review`, sem Slack |
| IA fora | Salvar a chave válida, configurar uma chave Gemini inválida e enviar um chamado completo | `Error` com `Error_Detail`, Form Ending exibido e nenhum aviso no canal da equipe; depois, restaurar a chave válida |

Um agradecimento sem pedido, como "Só passando para agradecer o atendimento de ontem.", recebe `category` `other` e vai para `Manual_Review`, porque a regra de revisão manual vale para toda categoria `other`.

Uma falha em qualquer das três etapas de IA grava `Error` e `error_detail` e não entra no IF de confiança. Uma falha que interrompe a execução, como o Postgres indisponível, aciona o `error-handler`, que publica no Slack o nome do workflow, o id da execução e a mensagem de erro.

Os testes e o JSON versionado usam a faixa gratuita do `gemini-2.5-flash`. Na passagem SUP-9 a SUP-14: mensagem só com espaços gravou `Incomplete` (SUP-9); o agradecimento SUP-10 e a sugestão SUP-12 gravaram `Error` porque a saída de `Sentiment Analysis` parou em `MAX_TOKENS` no teto de 256 e o parser daquele nó rejeitou o JSON incompleto; o segundo agradecimento, SUP-11, gravou `Error` com `Model output doesn't fit required format`, porque o `Text Classifier` também parou em `MAX_TOKENS`; o pedido de status SUP-13 recebeu HTTP 429; a cobrança bloqueada SUP-14 gravou `Urgent` com `billing`, `high`, `negative` e `confidence` 1. `Manual_Review` e `Queued` não se repetiram nessa passagem. O schema da Basic LLM Chain já pedia só `priority`, `summary`, `responsible_team` e `draft_reply`; `category` e `sentiment` continuam vindo dos nós de classe. Depois que a cota voltou, um chamado completo com chave Gemini inválida gravou SUP-15 como `Error`, com `error_detail` `Bad request - please check your parameters`. A chave do `.env` foi restaurada e a consulta ao modelo respondeu HTTP 200. Antes de gravar o vídeo, o autor poderá trocar apenas o modelo por uma opção paga do Gemini para reduzir o risco de HTTP 429, mantendo o mesmo nó, a mesma credencial, a cadeia, o prompt e o parser.

## Evidências

O formulário, o canvas de `ticket-triage`, a execução 14 e o registro `SUP-14` em `triage.tickets` permanecem nas imagens abaixo. `print-erro.png` é a execução 15, a rota `Error` da chave inválida; o editor lista essa execução como `Waiting`, e o detalhe gravado em `triage.tickets` é `Bad request - please check your parameters`. A imagem do Slack é o alerta urgente de `SUP-14`.

| Evidência | Arquivo |
|---|---|
| Formulário em `/form/ticket` | [print-form.png](docs/images/print-form.png) |
| Canvas do workflow `ticket-triage` | [print-n8n-workflow.png](docs/images/print-n8n-workflow.png) |
| Execuções reais no n8n | [print-n8n-execucao.png](docs/images/print-n8n-execucao.png) |
| Registro urgente no Postgres (`triage.tickets`) | [print-postgres-ticket.png](docs/images/print-postgres-ticket.png) |
| Alerta urgente de `SUP-14` no Slack | [print-slack-urgent.png](docs/images/print-slack-urgent.png) |
| Execução 15, rota `Error` | [print-erro.png](docs/images/print-erro.png) |

![Formulário](docs/images/print-form.png)

![Workflow no n8n](docs/images/print-n8n-workflow.png)

![Execução no n8n](docs/images/print-n8n-execucao.png)

![Registro urgente no Postgres](docs/images/print-postgres-ticket.png)

![Alerta urgente de SUP-14 no Slack](docs/images/print-slack-urgent.png)

![Execução 15 da rota Error](docs/images/print-erro.png)

A parte teórica em PDF está em [docs/Arquitetura-Triagem-Chamados.pdf](docs/Arquitetura-Triagem-Chamados.pdf).
