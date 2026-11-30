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
    "AIRTABLE_TOKEN",
    "AIRTABLE_BASE_ID",
    "AIRTABLE_TABLE_ID",
    "SLACK_CHANNEL",
    "SLACK_BOT_TOKEN",
    "N8N_OWNER_EMAIL",
    "N8N_OWNER_PASSWORD",
  ]) {
    if (!env.includes(`${key}=`)) fail(`env missing ${key}`);
  }
  for (const forbidden of [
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
  if (!ignore.includes(".env")) fail("gitignore must ignore .env");
}

for (const path of [
  "configs/form.md",
  "configs/triage-prompt.md",
  "configs/airtable-schema.md",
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

if (fs.existsSync("configs/airtable-schema.md")) {
  const schema = read("configs/airtable-schema.md");
  for (const status of [
    "Incomplete",
    "Manual_Review",
    "Urgent",
    "Routed",
    "Queued",
    "Error",
  ]) {
    if (!schema.includes(status)) fail(`schema missing ${status}`);
  }
}

for (const path of ["n8n/ticket-triage.json", "n8n/error-handler.json"]) {
  if (!fs.existsSync(path)) fail(`missing ${path}`);
}

const secret = /sk-[A-Za-z0-9]{8,}|pat[A-Za-z0-9]{8,}|hooks\.slack\.com\/services\/T[A-Z0-9]+\/B|xoxb-[A-Za-z0-9-]{8,}/;

function assertWorkflow(path, required, forbidden = []) {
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
  for (const piece of forbidden) {
    if (blob.includes(piece)) fail(`${path} must not contain ${piece}`);
  }
}

const retiredModelStrings = [
  "lmChat" + "Open" + "Ai",
  "gpt-5" + "-mini",
  "OPEN" + "AI_API_KEY",
];

assertWorkflow(
  "n8n/ticket-triage.json",
  [
    "ticket-triage",
    "n8n-nodes-base.formTrigger",
    "n8n-nodes-base.if",
    "n8n-nodes-base.switch",
    "n8n-nodes-base.airtable",
    "n8n-nodes-base.slack",
    "n8n-nodes-base.form",
    "@n8n/n8n-nodes-langchain.chainLlm",
    "@n8n/n8n-nodes-langchain.lmChatGoogleGemini",
    "@n8n/n8n-nodes-langchain.outputParserStructured",
    "models/gemini-2.5-flash",
    "Gemini account",
    "SUP-{{ $execution.id }}",
    "\"webhookId\":\"ticket\"",
    "\"path\":\"ticket\"",
    "Incomplete",
    "Manual_Review",
    "Urgent",
    "Routed",
    "Queued",
    "Error",
  ],
  [
    "n8n-nodes-base.httpRequest",
    ...retiredModelStrings,
  ],
);

assertWorkflow(
  "n8n/error-handler.json",
  ["error-handler", "n8n-nodes-base.errorTrigger", "n8n-nodes-base.slack"],
  ["n8n-nodes-base.httpRequest"],
);

function parseWorkflow(path) {
  if (!fs.existsSync(path)) return null;
  try {
    return JSON.parse(read(path));
  } catch {
    return null;
  }
}

const triage = parseWorkflow("n8n/ticket-triage.json");
if (triage) {
  const formTrigger = (triage.nodes || []).find(
    (n) => n.type === "n8n-nodes-base.formTrigger",
  );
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
      if (!match) {
        fail(`form trigger missing fieldName ${fieldName}`);
      } else if (match.fieldLabel !== fieldLabel) {
        fail(`form trigger ${fieldName} label must be ${fieldLabel}`);
      }
    }
    if (formTrigger.parameters?.responseMode !== "lastNode") {
      fail('form trigger responseMode must be "lastNode"');
    }
    if (formTrigger.webhookId !== "ticket") {
      fail('form trigger webhookId must be "ticket"');
    }
    if (formTrigger.parameters?.path !== "ticket") {
      fail('form trigger path must be "ticket"');
    }
  }
}

function auditSlackNode(workflow, { label, nodeName, textRules }) {
  if (!workflow) return;
  const matches = (workflow.nodes || []).filter(
    (n) => n.type === "n8n-nodes-base.slack" && n.name === nodeName,
  );
  if (matches.length === 0) {
    fail(`${label} missing Slack node ${nodeName}`);
    return;
  }
  if (matches.length > 1) {
    fail(`${label} has duplicate Slack node ${nodeName}`);
    return;
  }
  const node = matches[0];
  const p = node.parameters || {};
  if (p.authentication !== "accessToken") {
    fail(`${label} ${nodeName} authentication must be accessToken`);
  }
  if (p.resource !== "message") {
    fail(`${label} ${nodeName} resource must be message`);
  }
  if (p.operation !== "post") {
    fail(`${label} ${nodeName} operation must be post`);
  }
  if (p.select !== "channel") {
    fail(`${label} ${nodeName} select must be channel`);
  }
  const channelId = p.channelId || {};
  if (channelId.mode !== "name") {
    fail(`${label} ${nodeName} channelId.mode must be name`);
  }
  if (typeof channelId.value !== "string" || !channelId.value.includes("$env.SLACK_CHANNEL")) {
    fail(`${label} ${nodeName} channelId.value must reference $env.SLACK_CHANNEL`);
  }
  if (p.messageType !== "text") {
    fail(`${label} ${nodeName} messageType must be text`);
  }
  const text = typeof p.text === "string" ? p.text : "";
  if (!text) {
    fail(`${label} ${nodeName} text must be a non-empty string`);
  }
  const bare = text.replace(/^=/, "");
  if (bare.includes("Email")) {
    fail(`${label} ${nodeName} text must not include Email`);
  }
  if (bare.includes("Normalize').item.json.message")) {
    fail(`${label} ${nodeName} text must not include the form message field`);
  }
  if (textRules?.startsWith && !bare.startsWith(textRules.startsWith)) {
    fail(`${label} ${nodeName} text must start with ${textRules.startsWith}`);
  }
  for (const needle of textRules?.includes || []) {
    if (!bare.includes(needle)) {
      fail(`${label} ${nodeName} text missing ${needle}`);
    }
  }
  const credName = node.credentials?.slackApi?.name;
  if (credName !== "Slack account") {
    fail(`${label} ${nodeName} credential must be named "Slack account"`);
  }
}

auditSlackNode(triage, {
  label: "ticket-triage",
  nodeName: "Slack Urgent",
  textRules: {
    startsWith: "URGENT",
    includes: ["responsible_team", "https://airtable.com/"],
  },
});
auditSlackNode(triage, {
  label: "ticket-triage",
  nodeName: "Slack Routed",
  textRules: {
    includes: ["responsible_team", "https://airtable.com/"],
  },
});

const handler = parseWorkflow("n8n/error-handler.json");
auditSlackNode(handler, {
  label: "error-handler",
  nodeName: "Slack Error",
  textRules: {
    includes: ["workflow", "execution", "error"],
  },
});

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
  for (const fact of ["gemini-2.5-flash", "Airtable", "Slack", "form/ticket"]) {
    if (!readme.includes(fact)) fail(`README missing ${fact}`);
  }
}

for (const path of [
  ".env.example",
  "README.md",
  "n8n/SETUP-WORKFLOW.md",
  "docs/decisoes-stack.md",
  "docs/parte-teorica.html",
  "docs/superpowers/specs/2026-11-30-triagem-chamados-design.md",
  "docs/superpowers/plans/2026-11-30-triagem-chamados.md",
  "AGENTS.md",
]) {
  if (!fs.existsSync(path)) continue;
  const contents = read(path);
  for (const forbidden of retiredModelStrings) {
    if (contents.includes(forbidden)) fail(`${path} must not contain ${forbidden}`);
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
  if (!html.includes("1.000")) fail("theory must state the Airtable free ceiling");
}

if (!fs.existsSync("docs/decisoes-stack.md")) fail("missing decision log");

const evidenceImages = [
  "print-form.png",
  "print-n8n-workflow.png",
  "print-n8n-execucao.png",
  "print-airtable-ticket.png",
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
