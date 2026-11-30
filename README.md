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

O formulário fica em `/form/chamado`. Cada envio cria uma execução independente.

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

Siga o guia [n8n/SETUP-WORKFLOW.md](n8n/SETUP-WORKFLOW.md). Ele cobre a inicialização em `http://localhost:5678`, a importação dos workflows, as credenciais `Gemini account`, `Airtable account` e `Slack account`, a criação da tabela e a publicação do formulário.

A parte acadêmica está em [docs/parte-teorica.html](docs/parte-teorica.html).

## Testes

| Cenário | Entrada | Resultado esperado |
|---|---|---|
| Urgente | Cobrança bloqueada, cliente irritado | `Urgent`, Slack com `URGENT` e protocolo na conclusão |
| Encaminhado | Dúvida sobre o status de um pedido | `Routed`, Slack com o time responsável |
| Fila | Elogio ou sugestão simples | `Queued`, sem Slack |
| Incompleto | Preencher Nome, um e-mail válido e Assunto, e colocar somente espaços na Mensagem | `Incomplete`, sem chamada de IA |
| Revisão | Texto vago: "preciso de ajuda" | `Manual_Review`, sem Slack |
| IA fora | Salvar a chave válida, configurar uma chave Gemini inválida e enviar um chamado completo | `Error` com `Error_Detail`, Form Ending exibido e nenhum aviso no canal da equipe; depois, restaurar a chave válida |

A credencial inválida é um erro tratado pelo nó Classify. Uma falha que interrompe a execução, como o Airtable indisponível, aciona o `error-handler`, que publica no Slack o nome do workflow, o id da execução e a mensagem de erro.

Os testes e o JSON versionado usam a faixa gratuita do `gemini-2.5-flash`. Antes de gravar o vídeo, o autor poderá trocar apenas o modelo por uma opção paga do Gemini para reduzir o risco de HTTP 429, mantendo o mesmo nó, a mesma credencial, a cadeia, o prompt e o parser.

## Evidências

As imagens serão adicionadas depois da execução final. Caminhos reservados:

- `docs/images/print-form.png`
- `docs/images/print-n8n-workflow.png`
- `docs/images/print-n8n-execucao.png`
- `docs/images/print-airtable-ticket.png`
- `docs/images/print-slack-urgent.png`
- `docs/images/print-erro.png`
