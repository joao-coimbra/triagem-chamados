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

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log("scaffold ok");
