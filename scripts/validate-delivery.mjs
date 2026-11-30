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
    "GEMINI_API_KEY",
    "OPENAI_API_KEY",
    "AIRTABLE_TOKEN",
    "AIRTABLE_BASE_ID",
    "AIRTABLE_TABLE_ID",
    "SLACK_WEBHOOK_URL",
  ]) {
    if (!env.includes(`${key}=`)) fail(`env missing ${key}`);
  }
  if (/sk-[A-Za-z0-9]/.test(env)) fail("env example contains an OpenAI key");
  if (/hooks\.slack\.com\/services\/T/.test(env)) fail("env example contains a Slack webhook");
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
  if (!form.includes("/form/chamado")) fail("form path missing");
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

const secret = /sk-[A-Za-z0-9]{8,}|pat[A-Za-z0-9]{8,}|hooks\.slack\.com\/services\/T[A-Z0-9]+\/B/;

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
  "n8n-nodes-base.airtable",
  "n8n-nodes-base.httpRequest",
  "n8n-nodes-base.form",
  "@n8n/n8n-nodes-langchain.chainLlm",
  "@n8n/n8n-nodes-langchain.lmChatOpenAi",
  "@n8n/n8n-nodes-langchain.outputParserStructured",
  "gpt-5-mini",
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
  "n8n-nodes-base.httpRequest",
]);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log("scaffold ok");
