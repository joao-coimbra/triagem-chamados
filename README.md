# Triagem inteligente de chamados

Automação de suporte criada no n8n para receber chamados, classificá-los com IA, registrar o histórico no Airtable e avisar o time responsável no Slack. A entrega usa o Google Gemini Chat Model `gemini-2.5-flash`.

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
    participant AI as Gemini
    participant DB as Airtable
    participant Chat as Slack

    Solicitante->>Form: Envia o chamado
    Form->>N8N: Inicia uma execução
    alt Dados incompletos
        N8N->>DB: Registra Incomplete
    else Dados completos
        N8N->>AI: Envia nome, assunto e mensagem
        AI-->>N8N: Devolve a classificação estruturada
        N8N->>DB: Registra o chamado e o status
        opt Prioridade alta ou média
            N8N->>Chat: Avisa o canal responsável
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
| `configs/` | Contratos do formulário, prompt e Airtable |
| `docs/decisoes-stack.md` | Registro das decisões técnicas |
| `docs/parte-teorica.html` | Parte teórica da entrega |

## Pré-requisitos

- Docker Desktop com Docker Compose
- Conta no Airtable
- Conta e API key do Google AI Studio com acesso ao `gemini-2.5-flash`
- Workspace do Slack com permissão para instalar um bot e um canal privado (`triagem-chamados`) para o alerta, com o bot do projeto convidado

## Como rodar

Siga o guia [n8n/SETUP-WORKFLOW.md](n8n/SETUP-WORKFLOW.md). O `n8n` é o editor em `http://localhost:5678`, o `n8n-worker` executa a fila com `command: worker`, o `redis` sustenta a fila e o `postgres` é o banco do n8n.

No compose desta entrega, os ports publicados são:

- `5678:5678` para o editor do n8n
- `5679:5678` para o `n8n-worker`
- `5432:5432` para o Postgres
- `6379:6379` para o Redis

Todos os serviços usam `restart: always`. O editor monta `./n8n-data:/home/node/.n8n`, enquanto o worker não monta dados locais do n8n. O `OFFLOAD_MANUAL_EXECUTIONS_TO_WORKERS=true` fica nos dois serviços para que a execução manual iniciada no editor seja enviada ao worker. A rede do compose se chama `unifecaf-ticket-triage` para marcar que esta pilha pertence ao projeto acadêmico da UniFECAF sem colidir com outros composes da UniFECAF. Os ports ficam sem aspas, no mesmo estilo do arquivo da aula. As variáveis `N8N_HOST`, `N8N_PORT`, `N8N_PROTOCOL` e `WEBHOOK_URL` vivem no `.env`. Os `POSTGRES_*` ficam só no `docker-compose.yml`.

Os registros de tickets continuam no Airtable. A migração desses tickets para Postgres não foi aceita nesta entrega.

A parte acadêmica está em [docs/parte-teorica.html](docs/parte-teorica.html).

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

A credencial inválida é um erro tratado pelo nó Classify. Uma falha que interrompe a execução, como o Airtable indisponível, aciona o `error-handler`, que publica no Slack o nome do workflow, o id da execução e a mensagem de erro.

Os testes e o JSON versionado usam a faixa gratuita do `gemini-2.5-flash`. Antes de gravar o vídeo, o autor poderá trocar apenas o modelo por uma opção paga do Gemini para reduzir o risco de HTTP 429, mantendo o mesmo nó, a mesma credencial, a cadeia, o prompt e o parser.

## Evidências

Capturas de uma execução real na faixa gratuita do `gemini-2.5-flash`, com Airtable e Slack conectados.

| Evidência | Arquivo |
|---|---|
| Formulário em `/form/ticket` | [print-form.png](docs/images/print-form.png) |
| Canvas do workflow `ticket-triage` | [print-n8n-workflow.png](docs/images/print-n8n-workflow.png) |
| Execução concluída com sucesso | [print-n8n-execucao.png](docs/images/print-n8n-execucao.png) |
| Registro urgente no Airtable | [print-airtable-ticket.png](docs/images/print-airtable-ticket.png) |
| Alerta `URGENT` no Slack | [print-slack-urgent.png](docs/images/print-slack-urgent.png) |
| Registro `Error` com `Error_Detail` | [print-erro.png](docs/images/print-erro.png) |

![Formulário](docs/images/print-form.png)

![Workflow no n8n](docs/images/print-n8n-workflow.png)

![Execução no n8n](docs/images/print-n8n-execucao.png)

![Registro urgente no Airtable](docs/images/print-airtable-ticket.png)

![Alerta urgente no Slack](docs/images/print-slack-urgent.png)

![Registro de erro no Airtable](docs/images/print-erro.png)

A parte teórica em PDF está em [docs/Arquitetura-Triagem-Chamados.pdf](docs/Arquitetura-Triagem-Chamados.pdf).
