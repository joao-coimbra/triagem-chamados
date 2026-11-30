# Triagem de chamados Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o repositório da triagem de chamados: n8n sobe local, os workflows importáveis classificam um chamado, gravam no Postgres e avisam o Slack, e a documentação cobre a rubrica de 7,0.

**Architecture:** O formulário n8n dispara uma execução por chamado. Um IF separa dados incompletos. A Basic LLM Chain devolve um JSON fixo. Outro IF e um Switch escolhem o status. Cada ramo grava uma linha em `triage.tickets` no Postgres e, quando a regra pede, publica no Slack usando o nó nativo. Um segundo workflow recebe o Error Trigger.

**Tech Stack:** n8n self-hosted (Docker Compose), Postgres local (`triage.tickets`), Google Gemini Chat Model `gemini-2.5-flash`, nó nativo do Slack (credencial `Slack account`, canal privado em `SLACK_CHANNEL`), Node.js para os validadores.

## Global Constraints

- Formulário em `/form/ticket`, sem autenticação, resposta quando o workflow termina.
- Rótulos do formulário em português. Field names e enums em inglês.
- Uma chamada de IA. Nó raiz: Basic LLM Chain. Sub-nó: Google Gemini Chat Model `gemini-2.5-flash`. Parser: Structured Output Parser.
- Construção, testes, JSON exportado e prints usam o Gemini gratuito.
- Antes do vídeo, o autor poderá selecionar um modelo pago do Gemini no mesmo nó e credencial para reduzir o risco de HTTP 429.
- Postgres: schema `triage`, tabela `tickets`, uma inserção por execução, sem busca e sem update.
- Status: `Incomplete`, `Manual_Review`, `Urgent`, `Routed`, `Queued`, `Error`.
- `confidence` menor que 0.6, ou `category` `other`, grava `Manual_Review` e não chama o Slack.
- `high` grava `Urgent` e o Slack começa com `URGENT`. `medium` grava `Routed` e cita `responsible_team`. `low` grava `Queued` e não chama o Slack.
- O prompt recebe `name`, `subject` e `message`. O e-mail fica só no Postgres. O Slack não recebe `Email` nem `Message`.
- Protocolo: `SUP-` + id da execução.
- Credenciais só no cofre do n8n. O repositório não contém chave, token nem URL de webhook.
- Postgres e Slack são os sistemas usados pela automação. O Gemini cumpre a etapa de IA.
- Sem AI Agent, memória, base vetorial, Gmail, Tally, Discord ou túnel.
- Não criar commit git salvo pedido explícito do usuário nesta sessão.
- O vídeo não é arquivo do repositório. Quem grava é o autor, com o roteiro da spec.

## File structure

- `docker-compose.yml` sobe o n8n.
- `.env.example` lista variáveis vazias. `.gitignore` impede o `.env` real e o volume local.
- `configs/triage-prompt.md` é o prompt e o schema.
- `configs/postgres-schema.sql` é o schema da persistência.
- `configs/form.md` é o formulário.
- `n8n/ticket-triage.json` é o workflow principal, já com o nó do Gemini.
- `n8n/error-handler.json` é o Error Trigger.
- `n8n/SETUP-WORKFLOW.md` explica credenciais e publicação.
- `scripts/validate-delivery.mjs` falha se faltar peça da rubrica ou se aparecer segredo.
- `docs/decisoes-stack.md` registra escolha, motivo e valor.
- `docs/parte-teorica.html` é a fonte da parte teórica.
- `README.md` é só o guia de execução.
- `docs/images/print-*.png` nasce depois da execução real. Esta leva não inventa print.

---

### Task 1: Sobe o n8n sem segredo

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `scripts/validate-delivery.mjs`
- Test: `node scripts/validate-delivery.mjs`

**Interfaces:**
- Consumes: nada.
- Produces: n8n em `http://localhost:5678` quando o usuário rodar o compose. Variáveis `N8N_HOST`, `N8N_PORT`, `N8N_PROTOCOL`, `WEBHOOK_URL`, `N8N_ENCRYPTION_KEY`, `GEMINI_API_KEY`, `SLACK_CHANNEL`, `SLACK_BOT_TOKEN`.

- [ ] **Step 1: Write the failing check**

Criar `scripts/validate-delivery.mjs` só com as checagens de scaffold. O script ainda não olha workflow nem docs.

```javascript
import fs from "node:fs";

const errors = [];
const fail = (message) => errors.push(message);
const read = (path) => fs.readFileSync(path, "utf8");

if (!fs.existsSync("docker-compose.yml")) fail("missing docker-compose.yml");
if (!fs.existsSync(".env.example")) fail("missing .env.example");
if (!fs.existsSync(".gitignore")) fail("missing .gitignore");

if (fs.existsSync("docker-compose.yml")) {
  const compose = read("docker-compose.yml");
  if (!compose.includes("5678:5678")) fail("compose must publish 5678");
  if (!compose.includes("n8nio/n8n")) fail("compose must use the n8n image");
}

if (fs.existsSync(".env.example")) {
  const env = read(".env.example");
  for (const key of [
    "N8N_HOST",
    "N8N_PORT",
    "N8N_PROTOCOL",
    "WEBHOOK_URL",
    "N8N_ENCRYPTION_KEY",
    "GEMINI_API_KEY",
    "SLACK_CHANNEL",
    "SLACK_BOT_TOKEN",
  ]) {
    if (!env.includes(`${key}=`)) fail(`env missing ${key}`);
  }
  if (/hooks\.slack\.com\/services\/T/.test(env)) fail("env example contains a Slack webhook");
  if (/xoxb-/.test(env)) fail("env example contains a Slack bot token");
}

if (fs.existsSync(".gitignore")) {
  const ignore = read(".gitignore");
  if (!ignore.includes(".env")) fail("gitignore must ignore .env");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("scaffold ok");
```

- [ ] **Step 2: Run the check and confirm it fails**

Run: `node scripts/validate-delivery.mjs`

Expected: exit 1, `missing docker-compose.yml`.

- [ ] **Step 3: Add the scaffold files**

`docker-compose.yml`:

```yaml
services:
  n8n:
    image: docker.n8n.io/n8nio/n8n:latest
    ports:
      - "5678:5678"
    env_file:
      - .env
    environment:
      - GENERIC_TIMEZONE=America/Sao_Paulo
      - N8N_HOST=localhost
      - N8N_PORT=5678
      - N8N_PROTOCOL=http
      - WEBHOOK_URL=http://localhost:5678/
    volumes:
      - n8n_data:/home/node/.n8n

volumes:
  n8n_data:
```

`.env.example`:

```bash
GENERIC_TIMEZONE=America/Sao_Paulo
N8N_HOST=localhost
N8N_PORT=5678
N8N_PROTOCOL=http
WEBHOOK_URL=http://localhost:5678/
N8N_ENCRYPTION_KEY=
GEMINI_API_KEY=
SLACK_CHANNEL=
SLACK_BOT_TOKEN=
```

`.gitignore`:

```gitignore
.env
.n8n/
n8n_data/
node_modules/
```

- [ ] **Step 4: Run the check again**

Run: `node scripts/validate-delivery.mjs`

Expected: `scaffold ok` and exit 0.

---

### Task 2: Contratos do formulário, do prompt e do Postgres

**Files:**
- Create: `configs/form.md`
- Create: `configs/triage-prompt.md`
- Create: `configs/postgres-schema.sql`
- Modify: `scripts/validate-delivery.mjs`
- Test: `node scripts/validate-delivery.mjs`

**Interfaces:**
- Consumes: o script da Task 1.
- Produces: enums `access|billing|order|technical|other`, `high|medium|low`, `positive|neutral|negative`, `access|billing|sales|support`, e os status gravados no Postgres. O workflow da Task 3 copia esses valores sem renomear.

- [ ] **Step 1: Extend the check so it fails on missing contracts**

Acrescentar ao final de `scripts/validate-delivery.mjs`, antes do `if (errors.length)`:

```javascript
for (const path of [
  "configs/form.md",
  "configs/triage-prompt.md",
  "configs/postgres-schema.sql",
]) {
  if (!fs.existsSync(path)) fail(`missing ${path}`);
}

if (fs.existsSync("configs/form.md")) {
  const form = read("configs/form.md");
  for (const name of ["name", "email", "subject", "message"]) {
    if (!form.includes(`\`${name}\``)) fail(`form missing ${name}`);
  }
  if (!form.includes("/form/ticket")) fail("form path missing");
}

if (fs.existsSync("configs/triage-prompt.md")) {
  const prompt = read("configs/triage-prompt.md");
  for (const token of [
    "access",
    "billing",
    "order",
    "technical",
    "other",
    "high",
    "medium",
    "low",
    "positive",
    "neutral",
    "negative",
    "sales",
    "support",
    "draft_reply",
    "confidence",
  ]) {
    if (!prompt.includes(token)) fail(`prompt missing ${token}`);
  }
  if (!prompt.includes("Do not send the requester email")) {
    fail("prompt must keep email out of the model input");
  }
}

if (fs.existsSync("configs/postgres-schema.sql")) {
  const schema = read("configs/postgres-schema.sql");
  for (const piece of [
    "CREATE SCHEMA IF NOT EXISTS triage;",
    "CREATE TABLE IF NOT EXISTS triage.tickets",
    "Manual_Review",
    "CREATE OR REPLACE VIEW triage.urgent AS",
  ]) {
    if (!schema.includes(piece)) fail(`schema missing ${piece}`);
  }
}
```

- [ ] **Step 2: Run the check and confirm it fails**

Run: `node scripts/validate-delivery.mjs`

Expected: exit 1, `missing configs/form.md`.

- [ ] **Step 3: Write the three contract files**

`configs/form.md` contém o caminho `/form/ticket`, autenticação nenhuma, resposta quando o workflow termina, título `Abertura de chamado`, descrição `Descreva o problema. A triagem classifica e encaminha sozinha.`, botão `Enviar chamado`, e a tabela:

| Label | Field name | Tipo | Obrigatório |
|---|---|---|---|
| Nome | `name` | text | sim |
| E-mail | `email` | email | sim |
| Assunto | `subject` | text | sim |
| Mensagem | `message` | textarea | sim |

`configs/triage-prompt.md` contém este prompt e o schema:

```text
You are a support triage assistant. Return only JSON that matches the schema.
Read the ticket below. Do not send the requester email to the model. The email stays in Postgres.

Name: {{name}}
Subject: {{subject}}
Message: {{message}}

Choose category from access, billing, order, technical, other.
Choose priority from high, medium, low.
Choose sentiment from positive, neutral, negative.
Choose responsible_team from access, billing, sales, support.
Set confidence from 0 to 1.

Write summary and draft_reply in Brazilian Portuguese.
Map access to responsible_team access, billing to billing, order to sales, and technical to support.
If the ticket is vague, set category to other and confidence to 0.5 or below.
Use high when payment is blocked or the person is angry.
Use medium for a concrete question.
Use low for praise or a minor suggestion.
```

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "category",
    "priority",
    "sentiment",
    "summary",
    "responsible_team",
    "draft_reply",
    "confidence"
  ],
  "properties": {
    "category": { "enum": ["access", "billing", "order", "technical", "other"] },
    "priority": { "enum": ["high", "medium", "low"] },
    "sentiment": { "enum": ["positive", "neutral", "negative"] },
    "summary": { "type": "string" },
    "responsible_team": { "enum": ["access", "billing", "sales", "support"] },
    "draft_reply": { "type": "string" },
    "confidence": { "type": "number", "minimum": 0, "maximum": 1 }
  }
}
```

`configs/postgres-schema.sql` descreve o schema `triage`, a tabela `tickets`, uma inserção por execução, e as colunas `protocol`, `execution_id`, `name`, `email`, `subject`, `message`, `category`, `priority`, `sentiment`, `summary`, `responsible_team`, `draft_reply`, `confidence`, `status`, `error_detail`, `created_at`. `status` lista os seis valores. As views são `triage.urgent`, `triage.manual_review`, `triage.queue` e `triage.errors`.

- [ ] **Step 4: Run the check again**

Run: `node scripts/validate-delivery.mjs`

Expected: `scaffold ok` and exit 0.

---

### Task 3: Workflows importáveis

**Files:**
- Create: `n8n/ticket-triage.json`
- Create: `n8n/error-handler.json`
- Modify: `scripts/validate-delivery.mjs`
- Test: `node scripts/validate-delivery.mjs`

**Interfaces:**
- Consumes: field names e enums da Task 2.
- Produces: workflow `ticket-triage` e workflow `error-handler`. O README e o setup importam esses dois arquivos. O JSON principal contém a string `models/gemini-2.5-flash` e a expressão `SUP-{{ $execution.id }}`.

- [ ] **Step 1: Extend the check so it fails without the workflows**

Acrescentar antes do bloco final de erro:

```javascript
for (const path of ["n8n/ticket-triage.json", "n8n/error-handler.json"]) {
  if (!fs.existsSync(path)) fail(`missing ${path}`);
}

const secret = /sk-[A-Za-z0-9]{8,}|pat[A-Za-z0-9]{8,}|hooks\.slack\.com\/services\/T[A-Z0-9]+\/B|xoxb-[A-Za-z0-9-]{8,}/;

function assertWorkflow(path, required) {
  if (!fs.existsSync(path)) return;
  const raw = read(path);
  if (secret.test(raw)) fail(`${path} contains a secret`);
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    fail(`${path} is not JSON`);
    return;
  }
  const blob = JSON.stringify(json);
  for (const piece of required) {
    if (!blob.includes(piece)) fail(`${path} missing ${piece}`);
  }
}

assertWorkflow("n8n/ticket-triage.json", [
  "ticket-triage",
  "n8n-nodes-base.formTrigger",
  "n8n-nodes-base.if",
  "n8n-nodes-base.switch",
  "n8n-nodes-base.postgres",
  "n8n-nodes-base.slack",
  "n8n-nodes-base.form",
  "@n8n/n8n-nodes-langchain.chainLlm",
  "@n8n/n8n-nodes-langchain.lmChatGoogleGemini",
  "@n8n/n8n-nodes-langchain.outputParserStructured",
  "models/gemini-2.5-flash",
  "SUP-{{ $execution.id }}",
  "chamado",
  "Incomplete",
  "Manual_Review",
  "Urgent",
  "Routed",
  "Queued",
  "Error",
]);

assertWorkflow("n8n/error-handler.json", [
  "error-handler",
  "n8n-nodes-base.errorTrigger",
  "n8n-nodes-base.slack",
]);
```

A validação também recusa qualquer `n8n-nodes-base.httpRequest` nos dois workflows, recusa referências a Airtable e exige o nó nativo do Slack (`resource` `message`, `operation` `post`, `authentication` `accessToken`, credencial `Slack account`, canal via `$env.SLACK_CHANNEL`).

- [ ] **Step 2: Run the check and confirm it fails**

Run: `node scripts/validate-delivery.mjs`

Expected: exit 1, `missing n8n/ticket-triage.json`.

- [ ] **Step 3: Build `n8n/ticket-triage.json`**

Montar um JSON que o n8n importa. Nomes dos nós, nesta ordem de execução:

1. `Form Trigger`, path `chamado`, sem autenticação, `responseMode` quando o workflow termina. Campos `name`, `email`, `subject`, `message` com os labels Nome, E-mail, Assunto, Mensagem. Todos obrigatórios.
2. `Normalize`, nó Set/Edit Fields. `Protocol` = `SUP-{{ $execution.id }}`. `Execution_Id` = `{{ $execution.id }}`. Copiar `name`, `email`, `subject`, `message`.
3. `Required fields`, IF. Verdadeiro só quando os quatro campos, depois de `trim`, têm tamanho maior que zero.
4. Ramo falso: `Postgres Incomplete`, operação insert, `status` = `Incomplete`. Depois `Form Ending Incomplete`, título `Chamado incompleto`, mensagem com o protocolo.
5. Ramo verdadeiro: `Classify`, Basic LLM Chain, prompt de `configs/triage-prompt.md` com `name`, `subject` e `message`. Sem `email` no prompt. `onError` = continue. A saída de erro não conecta no IF de confiança.
6. Sub-nó `Gemini Chat Model`, modelo `gemini-2.5-flash`, credencial nomeada `Gemini account`.
7. Sub-nó `Structured Output Parser` com o schema da Task 2.
8. Saída de erro da Chain: `Postgres Error`, `status` = `Error`, `error_detail` com a mensagem do erro. Depois `Form Ending Error`: `Chamado registrado para revisão técnica` e o protocolo.
9. `Needs review`, IF. Verdadeiro quando `confidence < 0.6` ou `category` é `other`.
10. Ramo verdadeiro: `Postgres Manual Review`, `status` = `Manual_Review`, sem HTTP. Depois `Form Ending Review`.
11. `Route priority`, Switch com regras `high`, `medium`, `low` sobre `priority`.
12. `high`: `Postgres Urgent` com `status` `Urgent`, depois `Slack Urgent`, nó nativo do Slack (`n8n-nodes-base.slack`, `authentication` `accessToken`, credencial `Slack account`, canal por `={{ $env.SLACK_CHANNEL }}` em modo `name`). Texto começa em `URGENT`, com protocolo, prioridade, `responsible_team`, resumo e `Execution ID`. Sem email e sem mensagem original. Depois `Form Ending Urgent`.
13. `medium`: `Postgres Routed`, `status` `Routed`, `Slack Routed` (mesmo nó nativo e credencial) citando `responsible_team`, `Form Ending Routed`.
14. `low`: `Postgres Queued`, `status` `Queued`, sem HTTP, `Form Ending Queued`.

Cada Form Ending mostra o protocolo e o `Status`. Os ramos são exclusivos: um envio executa um único Form Ending.

Não colocar chave dentro do JSON. A credencial aparece pelo nome.

- [ ] **Step 4: Build `n8n/error-handler.json`**

Nó `Error Trigger` ligado a `Slack Error`, nó nativo do Slack (`n8n-nodes-base.slack`, `authentication` `accessToken`, credencial `Slack account`, canal por `={{ $env.SLACK_CHANNEL }}`). O texto leva o nome do workflow, o id da execução e a mensagem de erro. Em `ticket-triage`, `settings.errorWorkflow` aponta para `error-handler` pelo nome. Se o import do n8n exigir o id interno, o `SETUP-WORKFLOW.md` manda religar o error workflow na UI depois do import.

- [ ] **Step 5: Run the check again**

Run: `node scripts/validate-delivery.mjs`

Expected: `scaffold ok` and exit 0.

---

### Task 4: README, setup, decisões e parte teórica

**Files:**
- Create: `README.md`
- Create: `n8n/SETUP-WORKFLOW.md`
- Create: `docs/decisoes-stack.md`
- Create: `docs/parte-teorica.html`
- Modify: `scripts/validate-delivery.mjs`
- Test: `node scripts/validate-delivery.mjs`

**Interfaces:**
- Consumes: caminhos e decisões da spec `docs/superpowers/specs/2026-11-30-triagem-chamados-design.md`.
- Produces: o guia que um colega usa para subir o n8n, e o HTML que vira o PDF.

- [ ] **Step 1: Extend the check for the required headings**

```javascript
if (!fs.existsSync("README.md")) fail("missing README.md");
if (fs.existsSync("README.md")) {
  const readme = read("README.md");
  for (const heading of [
    "Fluxo",
    "O que tem aqui",
    "Pré-requisitos",
    "Como rodar",
    "Evidências",
  ]) {
    if (!readme.includes(heading)) fail(`README missing ${heading}`);
  }
  for (const fact of ["gemini-2.5-flash", "Postgres", "Slack", "form/ticket"]) {
    if (!readme.includes(fact)) fail(`README missing ${fact}`);
  }
}

if (!fs.existsSync("docs/parte-teorica.html")) fail("missing theoretical html");
if (fs.existsSync("docs/parte-teorica.html")) {
  const html = read("docs/parte-teorica.html");
  for (const heading of [
    "Processo e problema",
    "Fluxo atual",
    "Arquitetura",
    "Sistemas e APIs",
    "Função da IA",
    "Erros e exceções",
    "Credenciais e dados",
  ]) {
    if (!html.includes(heading)) fail(`theory missing ${heading}`);
  }
  if (!html.includes("triage.tickets")) fail("theory must mention triage.tickets");
}

if (!fs.existsSync("docs/decisoes-stack.md")) fail("missing decision log");
```

- [ ] **Step 2: Run the check and confirm it fails**

Run: `node scripts/validate-delivery.mjs`

Expected: exit 1, `missing README.md`.

- [ ] **Step 3: Write `docs/decisoes-stack.md`**

Tabela com as linhas da spec: triagem de chamados, formulário n8n, Postgres local (`triage.tickets`), Chain com parser, Gemini em todo o projeto, campos em inglês, Slack como alerta interno pelo nó nativo, `draft_reply` no Postgres, Error Trigger separado. A linha do Slack registra a credencial `Slack account`, o bot token somente no cofre do n8n, o canal em `SLACK_CHANNEL` e a equipe nomeada na mensagem. Cada linha tem escolha, motivo e valor.

- [ ] **Step 4: Write `n8n/SETUP-WORKFLOW.md`**

Passos literais:

1. `copy .env.example .env` e `docker compose up -d`.
2. Abrir `http://localhost:5678` e criar a conta local.
3. Importar `n8n/error-handler.json` e `n8n/ticket-triage.json`.
4. Criar as credenciais `Gemini account`, `Postgres account` e `Slack account` (bot token `xoxb-...` no cofre do n8n, com os escopos `chat:write` e, se necessário, `channels:read`) na UI.
5. No Postgres, aplicar `configs/postgres-schema.sql` para criar `triage.tickets` e as views. Configurar essa conexão na credencial `Postgres account`. Nenhuma senha entra no Git.
6. No workflow principal, em Settings, escolher o error workflow `error-handler`.
7. Publicar o workflow e abrir `http://localhost:5678/form/ticket`.
8. Usar `gemini-2.5-flash` nos testes. Antes do vídeo, o autor poderá selecionar um modelo pago do Gemini no mesmo nó e credencial para reduzir o risco de HTTP 429.

- [ ] **Step 5: Write `README.md`**

Guia curto, no formato do módulo anterior: título, um parágrafo, sumário, um diagrama de sequência Mermaid (formulário, n8n, Gemini, Postgres, Slack), tabela do que tem no repositório, pré-requisitos, como rodar apontando para `n8n/SETUP-WORKFLOW.md`, tabela dos seis testes da spec, e a seção Evidências com os seis prints:

- `docs/images/print-form.png`
- `docs/images/print-n8n-workflow.png`
- `docs/images/print-n8n-execucao.png`
- `docs/images/print-airtable-ticket.png` (nome legado do print do registro persistido)
- `docs/images/print-slack-urgent.png`
- `docs/images/print-erro.png`

Enquanto os arquivos de imagem não existirem, o README deixa o caminho e não inventa a figura. A parte teórica fica só como link para `docs/parte-teorica.html`.

- [ ] **Step 6: Write `docs/parte-teorica.html`**

HTML simples, em português, com as sete seções que o validador exige. O texto fala das decisões, não do que é um nó do n8n. Incluir o fato de cada envio ser uma execução independente, a operação local com n8n, Postgres e Redis, e a divisão dos dados: e-mail só no Postgres, prompt sem e-mail, Slack sem e-mail e sem mensagem integral. O fluxo atual menciona formulário, e-mail e outros canais. A versão entregue automatiza o formulário.

- [ ] **Step 7: Run the check again**

Run: `node scripts/validate-delivery.mjs`

Expected: `scaffold ok` and exit 0.

---

### Task 5: Execução real, prints e PDF

**Files:**
- Create: `docs/images/print-form.png`
- Create: `docs/images/print-n8n-workflow.png`
- Create: `docs/images/print-n8n-execucao.png`
- Create: `docs/images/print-airtable-ticket.png`
- Create: `docs/images/print-slack-urgent.png`
- Create: `docs/images/print-erro.png`
- Create: `docs/Arquitetura-Triagem-Chamados.pdf`
- Modify: `n8n/ticket-triage.json` somente se o import na UI exigir ajuste de credencial ou de error workflow. Reexportar com `gemini-2.5-flash` ligado.

**Interfaces:**
- Consumes: workflows e setup das tasks 3 e 4. Credenciais que só o usuário possui.
- Produces: evidência visual e o PDF. Sem essas peças a rubrica prática e a teórica ficam incompletas.

- [ ] **Step 1: Confirm the files still validate before the live run**

Run: `node scripts/validate-delivery.mjs`

Expected: `scaffold ok`.

- [ ] **Step 2: Start n8n and import**

Run: `docker compose up -d`

Abrir `http://localhost:5678`, importar os dois JSON e religar credenciais e error workflow como no setup. Na construção, classificar com `gemini-2.5-flash`.

- [ ] **Step 3: Run the five construction cases on Gemini**

| Caso | Mensagem | Esperado |
|---|---|---|
| Urgente | "Minha cobrança foi bloqueada e ninguém responde. Estou indignado." | `Urgent` em `triage.tickets` e Slack com `URGENT` |
| Encaminhado | "Qual o status do pedido 4821?" | `Routed` e Slack com o time |
| Fila | "Só passando para agradecer o atendimento de ontem." | `Queued`, sem Slack |
| Incompleto | Mensagem vazia | `Incomplete`, sem chamada de IA |
| Revisão | "preciso de ajuda" | `Manual_Review`, sem Slack |

Se o Gemini responder 429, registrar `Error` e repetir uma vez depois de esperar. Não transformar isso em loop.

- [ ] **Step 4: Run the evidence pass on Gemini**

Manter o Google Gemini Chat Model `gemini-2.5-flash` e repetir os cinco casos. No sexto, salvar a chave válida, colocar uma chave inválida, enviar um chamado completo, confirmar `Error` e `error_detail`, e devolver a chave válida. Exportar de novo `n8n/ticket-triage.json` com o Gemini ligado.

- [ ] **Step 5: Capture the six prints and the PDF**

Salvar as imagens nos caminhos do README, a partir da execução Gemini. Abrir `docs/parte-teorica.html`, imprimir para `docs/Arquitetura-Triagem-Chamados.pdf` em A4. Conferir que o README aponta para arquivos que existem.

- [ ] **Step 6: Leave the video for the author**

Com os prints prontos, o autor pode selecionar um modelo pago do Gemini no mesmo nó e credencial para reduzir o risco de HTTP 429. Depois, grava até 4 minutos na ordem da spec: problema, canvas, execução urgente ao vivo, JSON do Gemini, erro já executado, Postgres e Slack. Publica no YouTube não listado, Loom ou Drive, e testa o link numa janela anônima. O arquivo não entra no repositório.

- [ ] **Step 7: Final check**

Run: `node scripts/validate-delivery.mjs`

Expected: exit 0. Conferir também que `n8n/ticket-triage.json` contém `models/gemini-2.5-flash` e não contém segredo.
