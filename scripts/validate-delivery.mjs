import fs from "node:fs";

const errors = [];
const fail = (message) => errors.push(message);
const read = (path) => fs.readFileSync(path, "utf8");

const requiredFiles = [
  "docker-compose.yml",
  ".env.example",
  ".gitignore",
  "configs/form.md",
  "configs/triage-prompt.md",
  "configs/postgres-schema.sql",
  "n8n/ticket-triage.json",
  "n8n/error-handler.json",
  "README.md",
  "n8n/SETUP-WORKFLOW.md",
  "docs/decisoes-stack.md",
  "docs/parte-teorica.html",
];

for (const path of requiredFiles) {
  if (!fs.existsSync(path)) fail(`missing ${path}`);
}

const secret = /sk-[A-Za-z0-9]{8,}|pat[A-Za-z0-9]{8,}|hooks\.slack\.com\/services\/T[A-Z0-9]+\/B|xoxb-[A-Za-z0-9-]{8,}/;
const retiredModelStrings = [
  "lmChat" + "Open" + "Ai",
  "gpt-5" + "-mini",
  "OPEN" + "AI_API_KEY",
];

if (fs.existsSync("docker-compose.yml")) {
  const compose = read("docker-compose.yml");
  for (const needle of [
    "5678:5678",
    "5679:5678",
    "5432:5432",
    "6379:6379",
    "docker.n8n.io/n8nio/n8n:latest",
    "ankane/pgvector",
    "redis:alpine",
    "command: worker",
    "restart: always",
    "unifecaf-ticket-triage",
    "./n8n-data:/home/node/.n8n",
    "./postgres-data:/var/lib/postgresql/data",
    "./redis-data:/data",
    "OFFLOAD_MANUAL_EXECUTIONS_TO_WORKERS=true",
    "N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true",
    "N8N_RUNNERS_ENABLED=true",
    "DB_TYPE=postgresdb",
    "DB_POSTGRESDB_HOST=postgres",
    "POSTGRES_USER=postgres",
  ]) {
    if (!compose.includes(needle)) fail(`compose missing ${needle}`);
  }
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
  for (const forbidden of [
    "AIRTABLE_TOKEN=",
    "AIRTABLE_BASE_ID=",
    "AIRTABLE_TABLE_ID=",
    "N8N_OWNER_EMAIL=",
    "N8N_OWNER_PASSWORD=",
    "GENERIC_TIMEZONE=",
    "TZ=",
    "N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=",
    "N8N_RUNNERS_ENABLED=",
    "N8N_BLOCK_ENV_ACCESS_IN_NODE=",
    "N8N_GIT_NODE_DISABLE_BARE_REPOS=",
    "DB_TYPE=",
    "DB_POSTGRESDB_DATABASE=",
    "DB_POSTGRESDB_HOST=",
    "DB_POSTGRESDB_PORT=",
    "DB_POSTGRESDB_USER=",
    "DB_POSTGRESDB_PASSWORD=",
    "EXECUTIONS_MODE=",
    "QUEUE_BULL_REDIS_HOST=",
    "OFFLOAD_MANUAL_EXECUTIONS_TO_WORKERS=",
    "POSTGRES_USER=",
    "POSTGRES_PASSWORD=",
    "POSTGRES_DB=",
  ]) {
    if (env.includes(forbidden)) fail(`env example must not contain ${forbidden.slice(0, -1)}`);
  }
  if (/hooks\.slack\.com\/services\/T/.test(env)) fail("env example contains a Slack webhook");
  if (/xoxb-/.test(env)) fail("env example contains a Slack bot token");
}

if (fs.existsSync(".gitignore")) {
  const ignore = read(".gitignore");
  for (const key of [".env", "n8n-data/", "postgres-data/", "redis-data/"]) {
    if (!ignore.includes(key)) fail(`gitignore missing ${key}`);
  }
}

if (fs.existsSync("configs/form.md")) {
  const form = read("configs/form.md");
  for (const piece of ["/form/ticket", "`name`", "`email`", "`subject`", "`message`"]) {
    if (!form.includes(piece)) fail(`form config missing ${piece}`);
  }
}

if (fs.existsSync("configs/triage-prompt.md")) {
  const prompt = read("configs/triage-prompt.md");
  for (const token of [
    "high",
    "medium",
    "low",
    "priority",
    "summary",
    "sales",
    "support",
    "responsible_team",
    "draft_reply",
    "Do not send the requester email",
    "The email stays in Postgres.",
  ]) {
    if (!prompt.includes(token)) fail(`prompt missing ${token}`);
  }
  for (const forbidden of [
    "Choose category from",
    "Choose sentiment from",
    "Set confidence from 0 to 1",
    "\"category\"",
    "\"sentiment\"",
  ]) {
    if (prompt.includes(forbidden)) fail(`prompt must not contain ${forbidden}`);
  }
}

if (fs.existsSync("configs/postgres-schema.sql")) {
  const schema = read("configs/postgres-schema.sql");
  for (const piece of [
    "CREATE SCHEMA IF NOT EXISTS triage;",
    "CREATE TABLE IF NOT EXISTS triage.tickets",
    "execution_id TEXT",
    "responsible_team TEXT",
    "error_detail TEXT",
    "created_at TIMESTAMPTZ",
    "Manual_Review",
    "CREATE OR REPLACE VIEW triage.urgent AS",
    "CREATE OR REPLACE VIEW triage.manual_review AS",
    "CREATE OR REPLACE VIEW triage.queue AS",
    "CREATE OR REPLACE VIEW triage.errors AS",
  ]) {
    if (!schema.includes(piece)) fail(`postgres schema missing ${piece}`);
  }
}

if (fs.existsSync("configs/airtable-schema.md")) {
  fail("configs/airtable-schema.md must be removed");
}

function parseWorkflow(path) {
  if (!fs.existsSync(path)) return null;
  const raw = read(path);
  if (secret.test(raw)) fail(`${path} contains a secret`);
  try {
    return JSON.parse(raw);
  } catch {
    fail(`${path} is not JSON`);
    return null;
  }
}

function assertWorkflowContains(path, required, forbidden = []) {
  if (!fs.existsSync(path)) return;
  const raw = read(path);
  for (const piece of required) {
    if (!raw.includes(piece)) fail(`${path} missing ${piece}`);
  }
  for (const piece of forbidden) {
    if (raw.includes(piece)) fail(`${path} must not contain ${piece}`);
  }
}

assertWorkflowContains(
  "n8n/ticket-triage.json",
  [
    "ticket-triage",
    "n8n-nodes-base.formTrigger",
    "n8n-nodes-base.if",
    "n8n-nodes-base.switch",
    "n8n-nodes-base.merge",
    "n8n-nodes-base.postgres",
    "n8n-nodes-base.slack",
    "n8n-nodes-base.form",
    "@n8n/n8n-nodes-langchain.chainLlm",
    "@n8n/n8n-nodes-langchain.sentimentAnalysis",
    "@n8n/n8n-nodes-langchain.textClassifier",
    "@n8n/n8n-nodes-langchain.lmChatGoogleGemini",
    "@n8n/n8n-nodes-langchain.outputParserStructured",
    "models/gemini-2.5-flash",
    "Gemini account",
    "Postgres account",
    "SUP-{{ $execution.id }}",
    "Incomplete",
    "Manual_Review",
    "Urgent",
    "Routed",
    "Queued",
    "Error",
  ],
  [
    "n8n-nodes-base.httpRequest",
    "Airtable",
    "AIRTABLE",
    "airtable",
    "@n8n/n8n-nodes-langchain.agent",
    "@n8n/n8n-nodes-langchain.informationExtractor",
    ...retiredModelStrings,
  ],
);

assertWorkflowContains(
  "n8n/error-handler.json",
  ["error-handler", "n8n-nodes-base.errorTrigger", "n8n-nodes-base.slack"],
  [
    "n8n-nodes-base.httpRequest",
    "@n8n/n8n-nodes-langchain.agent",
    "@n8n/n8n-nodes-langchain.informationExtractor",
    ...retiredModelStrings,
  ],
);

const triage = parseWorkflow("n8n/ticket-triage.json");
const handler = parseWorkflow("n8n/error-handler.json");

function getNode(workflow, name) {
  return (workflow?.nodes || []).find((node) => node.name === name);
}

if (triage) {
  const formTrigger = (triage.nodes || []).find((n) => n.type === "n8n-nodes-base.formTrigger");
  if (!formTrigger) {
    fail("ticket-triage missing Form Trigger node");
  } else {
    const values = formTrigger.parameters?.formFields?.values || [];
    const expectedFields = [
      { fieldName: "name", fieldLabel: "Nome" },
      { fieldName: "email", fieldLabel: "E-mail" },
      { fieldName: "subject", fieldLabel: "Assunto" },
      { fieldName: "message", fieldLabel: "Mensagem" },
    ];
    for (const { fieldName, fieldLabel } of expectedFields) {
      const match = values.find((v) => v.fieldName === fieldName);
      if (!match) fail(`form trigger missing fieldName ${fieldName}`);
      if (match && match.fieldLabel !== fieldLabel) fail(`form trigger ${fieldName} label must be ${fieldLabel}`);
    }
    if (formTrigger.parameters?.responseMode !== "lastNode") fail('form trigger responseMode must be "lastNode"');
    if (formTrigger.webhookId !== "ticket") fail('form trigger webhookId must be "ticket"');
    if (formTrigger.parameters?.path !== "ticket") fail('form trigger path must be "ticket"');
  }

  const postgresNodeNames = [
    "Postgres Incomplete",
    "Postgres Error",
    "Postgres Manual Review",
    "Postgres Urgent",
    "Postgres Routed",
    "Postgres Queued",
  ];

  for (const nodeName of postgresNodeNames) {
    const node = getNode(triage, nodeName);
    if (!node) {
      fail(`ticket-triage missing ${nodeName}`);
      continue;
    }
    if (node.type !== "n8n-nodes-base.postgres") fail(`${nodeName} must use Postgres node`);
    if (node.parameters?.operation !== "insert") fail(`${nodeName} operation must be insert`);
    if (node.parameters?.schema?.value !== "triage") fail(`${nodeName} schema must be triage`);
    if (node.parameters?.table?.value !== "tickets") fail(`${nodeName} table must be tickets`);
    if (node.credentials?.postgres?.name !== "Postgres account") fail(`${nodeName} credential must be Postgres account`);
  }

  const sentimentNode = getNode(triage, "Sentiment Analysis");
  if (!sentimentNode) {
    fail("ticket-triage missing Sentiment Analysis");
  } else {
    if (sentimentNode.type !== "@n8n/n8n-nodes-langchain.sentimentAnalysis") fail("Sentiment Analysis must use the sentimentAnalysis node");
    if (sentimentNode.parameters?.options?.includeDetailedResults !== true) fail("Sentiment Analysis must include detailed results");
  }

  const classifierNode = getNode(triage, "Text Classifier");
  if (!classifierNode) {
    fail("ticket-triage missing Text Classifier");
  } else {
    if (classifierNode.type !== "@n8n/n8n-nodes-langchain.textClassifier") fail("Text Classifier must use the textClassifier node");
    if (classifierNode.parameters?.options?.fallback !== "other") fail('Text Classifier fallback must be "other"');
    if (classifierNode.parameters?.options?.includeConfidenceScores !== true) fail("Text Classifier must include confidence scores");
  }

  const parserNode = getNode(triage, "Structured Output Parser");
  if (!parserNode) {
    fail("ticket-triage missing Structured Output Parser");
  } else {
    let schema;
    try {
      schema = JSON.parse(parserNode.parameters?.inputSchema || "");
    } catch {
      fail("Structured Output Parser inputSchema is not JSON");
    }
    const required = schema?.required || [];
    const expected = ["priority", "summary", "responsible_team", "draft_reply"];
    if (JSON.stringify(required) !== JSON.stringify(expected)) {
      fail(`Structured Output Parser required fields must be ${expected.join(", ")}`);
    }
    if (schema?.additionalProperties !== false) {
      fail("Structured Output Parser must set additionalProperties false");
    }
    for (const forbidden of ["category", "sentiment", "confidence"]) {
      if (schema?.properties?.[forbidden]) {
        fail(`Structured Output Parser must not own ${forbidden}`);
      }
    }
  }

  const chainOutput = getNode(triage, "Normalize Chain Output");
  const chainFields = (chainOutput?.parameters?.assignments?.assignments || []).map((item) => item.name);
  if (JSON.stringify(chainFields) !== JSON.stringify(["priority", "summary", "responsible_team", "draft_reply"])) {
    fail("Normalize Chain Output must expose only priority, summary, responsible_team, draft_reply");
  }
  const classifyNode = getNode(triage, "Classify");
  if (!classifyNode) {
    fail("ticket-triage missing Classify");
  } else {
    const text = classifyNode.parameters?.text || "";
    for (const forbidden of ["Choose category from", "Choose sentiment from", "Set confidence from 0 to 1"]) {
      if (text.includes(forbidden)) fail(`Classify must not contain ${forbidden}`);
    }
  }

  const geminiNodes = (triage.nodes || []).filter(
    (node) => node.type === "@n8n/n8n-nodes-langchain.lmChatGoogleGemini",
  );
  if (geminiNodes.length !== 3) {
    fail(`ticket-triage must have exactly 3 Gemini chat models, found ${geminiNodes.length}`);
  }

  function assertGeminiOptions(nodeName, expected) {
    const node = getNode(triage, nodeName);
    if (!node) {
      fail(`ticket-triage missing ${nodeName}`);
      return;
    }
    if (node.type !== "@n8n/n8n-nodes-langchain.lmChatGoogleGemini") {
      fail(`${nodeName} must be a Gemini chat model`);
    }
    if (node.parameters?.modelName !== "models/gemini-2.5-flash") {
      fail(`${nodeName} model must be models/gemini-2.5-flash`);
    }
    if (node.credentials?.googlePalmApi?.name !== "Gemini account") {
      fail(`${nodeName} credential must be Gemini account`);
    }
    const options = node.parameters?.options || {};
    for (const [key, value] of Object.entries(expected)) {
      if (options[key] !== value) fail(`${nodeName} ${key} must be ${value}`);
    }
  }

  assertGeminiOptions("Gemini Chat Model Sentiment", {
    temperature: 0.1,
    topP: 0.8,
    topK: 20,
    maxOutputTokens: 256,
  });
  assertGeminiOptions("Gemini Chat Model Classifier", {
    temperature: 0,
    topP: 0.8,
    topK: 10,
    maxOutputTokens: 256,
  });
  assertGeminiOptions("Gemini Chat Model Classify", {
    temperature: 0.4,
    topP: 0.9,
    topK: 40,
    maxOutputTokens: 1024,
  });

  const modelLinks = {
    "Gemini Chat Model Sentiment": "Sentiment Analysis",
    "Gemini Chat Model Classifier": "Text Classifier",
    "Gemini Chat Model Classify": "Classify",
  };
  for (const [modelName, chainName] of Object.entries(modelLinks)) {
    const links = triage.connections?.[modelName]?.ai_languageModel?.[0] || [];
    if (links.length !== 1 || links[0].node !== chainName) {
      fail(`${modelName} must connect only to ${chainName}`);
    }
  }

  if (sentimentNode?.parameters?.options?.systemPromptTemplate) {
    fail("Sentiment Analysis must keep the built-in system instruction");
  }
  if (classifierNode?.parameters?.options?.systemPromptTemplate) {
    fail("Text Classifier must keep the built-in system instruction");
  }

  const linkedNames = new Set();
  for (const [source, byType] of Object.entries(triage.connections || {})) {
    linkedNames.add(source);
    for (const groups of Object.values(byType)) {
      for (const group of groups) {
        for (const link of group) linkedNames.add(link.node);
      }
    }
  }
  for (const node of triage.nodes || []) {
    if (!linkedNames.has(node.name)) fail(`ticket-triage node ${node.name} is disconnected`);
  }
}

function auditSlackNode(workflow, { label, nodeName, startsWith, includes = [] }) {
  const node = getNode(workflow, nodeName);
  if (!node) {
    fail(`${label} missing Slack node ${nodeName}`);
    return;
  }
  const p = node.parameters || {};
  if (p.authentication !== "accessToken") fail(`${label} ${nodeName} authentication must be accessToken`);
  if (p.resource !== "message") fail(`${label} ${nodeName} resource must be message`);
  if (p.operation !== "post") fail(`${label} ${nodeName} operation must be post`);
  if (p.select !== "channel") fail(`${label} ${nodeName} select must be channel`);
  const channelId = p.channelId || {};
  if (channelId.mode !== "name") fail(`${label} ${nodeName} channelId.mode must be name`);
  if (typeof channelId.value !== "string" || !channelId.value.includes("$env.SLACK_CHANNEL")) {
    fail(`${label} ${nodeName} channelId.value must reference $env.SLACK_CHANNEL`);
  }
  if (p.messageType !== "text") fail(`${label} ${nodeName} messageType must be text`);
  const text = typeof p.text === "string" ? p.text : "";
  const bare = text.replace(/^=/, "");
  if (!bare) fail(`${label} ${nodeName} text must be a non-empty string`);
  if (startsWith && !bare.startsWith(startsWith)) fail(`${label} ${nodeName} text must start with ${startsWith}`);
  if (bare.includes("https://airtable.com/")) fail(`${label} ${nodeName} must not include an Airtable URL`);
  if (bare.includes("Email")) fail(`${label} ${nodeName} must not include Email`);
  if (bare.includes("Normalize').item.json.message")) fail(`${label} ${nodeName} must not include the full message`);
  for (const needle of includes) {
    if (!bare.includes(needle)) fail(`${label} ${nodeName} text missing ${needle}`);
  }
  if (node.credentials?.slackApi?.name !== "Slack account") fail(`${label} ${nodeName} credential must be Slack account`);
}

auditSlackNode(triage, {
  label: "ticket-triage",
  nodeName: "Slack Urgent",
  startsWith: "URGENT",
  includes: ["responsible_team", "Execution ID"],
});

auditSlackNode(triage, {
  label: "ticket-triage",
  nodeName: "Slack Routed",
  includes: ["responsible_team", "Execution ID"],
});

auditSlackNode(handler, {
  label: "error-handler",
  nodeName: "Slack Error",
  includes: ["workflow", "execution", "error"],
});

if (fs.existsSync("README.md")) {
  const readme = read("README.md");
  for (const piece of [
    "Fluxo",
    "O que tem aqui",
    "Pré-requisitos",
    "Como rodar",
    "Evidências",
    "gemini-2.5-flash",
    "Postgres",
    "Slack",
    "form/ticket",
    "http://localhost:5678",
    "N8N_ENCRYPTION_KEY",
    "Postgres account",
    "SUP-14",
    "SUP-15",
    "alerta urgente de `SUP-14`",
    "Bad request - please check your parameters",
  ]) {
    if (!readme.includes(piece)) fail(`README missing ${piece}`);
  }
}

if (fs.existsSync("n8n/SETUP-WORKFLOW.md")) {
  const setup = read("n8n/SETUP-WORKFLOW.md");
  for (const piece of [
    "http://localhost:5678",
    "command: worker",
    "triage",
    "tickets",
    "Postgres account",
    "Gemini account",
    "Slack account",
    "N8N_ENCRYPTION_KEY",
  ]) {
    if (!setup.includes(piece)) fail(`SETUP missing ${piece}`);
  }
  for (const forbidden of ["N8N_OWNER_EMAIL", "N8N_OWNER_PASSWORD", "Airtable account", "configs/airtable-schema.md"]) {
    if (setup.includes(forbidden)) fail(`SETUP must not contain ${forbidden}`);
  }
}

if (fs.existsSync("docs/decisoes-stack.md")) {
  const decisions = read("docs/decisoes-stack.md");
  for (const piece of ["triage.tickets", "http://localhost:5678", "Postgres account", "N8N_ENCRYPTION_KEY"]) {
    if (!decisions.includes(piece)) fail(`decision log missing ${piece}`);
  }
}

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
  for (const piece of ["triage.tickets", "5678", "5679", "ankane/pgvector", "Redis", "N8N_ENCRYPTION_KEY", "You are a support triage assistant", "não usa prompt de AI Agent", "0.1 no sentimento", "0 na categoria", "0.4 na chain"]) {
    if (!html.includes(piece)) fail(`theory missing ${piece}`);
  }
}

for (const path of [
  ".env.example",
  "README.md",
  "n8n/SETUP-WORKFLOW.md",
  "docs/decisoes-stack.md",
  "docs/parte-teorica.html",
]) {
  if (!fs.existsSync(path)) continue;
  const contents = read(path);
  for (const forbidden of retiredModelStrings) {
    if (contents.includes(forbidden)) fail(`${path} must not contain ${forbidden}`);
  }
}

const evidenceImages = [
  "print-form.png",
  "print-n8n-workflow.png",
  "print-n8n-execucao.png",
  "print-postgres-ticket.png",
  "print-slack-urgent.png",
  "print-erro.png",
];
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
for (const name of evidenceImages) {
  const path = `docs/images/${name}`;
  if (!fs.existsSync(path)) {
    fail(`missing ${path}`);
    continue;
  }
  const bytes = fs.readFileSync(path);
  if (bytes.length < 5000 || !bytes.subarray(0, 4).equals(pngSignature)) {
    fail(`${path} is not a real PNG`);
  }
  if (fs.existsSync("README.md") && !read("README.md").includes(path)) {
    fail(`README does not reference ${path}`);
  }
}

for (const name of fs.readdirSync("docs")) {
  if (/^pdf-(preview|check)-/i.test(name) && name.endsWith(".png")) {
    fail(`scratch png left in docs: ${name}`);
  }
}

const pdfPath = "docs/Arquitetura-Triagem-Chamados.pdf";
if (!fs.existsSync(pdfPath)) {
  fail(`missing ${pdfPath}`);
} else {
  const pdf = fs.readFileSync(pdfPath);
  if (pdf.length < 20000 || pdf.subarray(0, 5).toString("latin1") !== "%PDF-") {
    fail(`${pdfPath} is not a real PDF`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log("scaffold ok");
