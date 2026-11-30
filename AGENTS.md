## Learned User Preferences

- Build this module as a portfolio piece. Use the free Gemini model during construction and tests. Before recording the demo, the author may request a paid Gemini model in the same node and credential to reduce the risk of HTTP 429.
- The committed workflow uses the Google Gemini Chat Model `gemini-2.5-flash`. Keep the chain, prompt, parser, node type, and credential fixed when changing only the Gemini model for the video.
- Keep code parameters, JSON keys, enums, and Airtable field names in English. Requester-facing prose (`summary`, `draft_reply`) and the project write-up stay in Portuguese.
- README is the how-to-run guide, modeled on `joao-coimbra/triagem-candidaturas-rh`. Academic narrative and the decision log (context, discarded alternative, and why) live under `docs/`, not in the README.
- Prefers Airtable on the free plan as the database. n8n orchestrates; Airtable automations and Airtable AI stay out.
- Lock the tool stack, nodes, and error paths with explicit options before implementation.
- Commit each completed progression on `main` of the public GitHub repository. Use Conventional Commits (`type(optional scope): imperative description`), not bracketed prefixes like `[xxx]: ...`.
- Use native n8n nodes for every integration and avoid the HTTP Request node whenever a native node exists.
- Do setup through CLI or API commands with keys already created. Use the Cursor browser only to log in, confirm, or create the keys, because browser automation costs more.

## Learned Workspace Facts

- This repo is the UniFECAF postgraduate module Automação de Processos e Workflows. Graded pieces: a theoretical document, an n8n workflow plus README, and a video of at most 4 minutes. The process is intelligent support-ticket triage.
- Approved AI step: one Basic LLM Chain with a Structured Output Parser, not the AI Agent node. The committed model is the Google Gemini Chat Model `gemini-2.5-flash`, credential `Gemini account`.
- Approved JSON contract: `category` (`access`, `billing`, `order`, `technical`, `other`), `priority` (`high`, `medium`, `low`), `sentiment` (`positive`, `neutral`, `negative`), `summary`, `responsible_team` (`access`, `billing`, `sales`, `support`), `draft_reply`, and `confidence` (0–1). Airtable uses the same names in Pascal_Snake.
- Routing: incomplete input stops before the model and records `Incomplete`. `confidence` below 0.6 or `category` `other` records `Manual_Review` and does not alert a team. `high` alerts the urgent channel and records `Urgent`. `medium` alerts `responsible_team` and records `Routed`. `low` only records `Queued`. Workflow `error-handler` alerts Slack when the execution fails.
- Intake is the n8n Form Trigger at `/form/chamado` with required fields `name`, `email`, `subject`, and `message`. The form waits until the run finishes. The internal team alert uses the native n8n Slack node (`n8n-nodes-base.slack`), credential `Slack account` (bot token stored only in the n8n credential vault), and one private channel (`triagem-chamados`) read from `SLACK_CHANNEL`; the message text names the team. Do not reuse the HR Screening Bot from the previous module, and invite only this project's bot into the private channel. The model receives `name`, `subject`, and `message`; requester email stays in Airtable. Workflow files are in the repo (`n8n/ticket-triage.json`, `n8n/error-handler.json`).
- Approved design is `docs/superpowers/specs/2026-11-30-triagem-chamados-design.md` and the implementation plan is `docs/superpowers/plans/2026-11-30-triagem-chamados.md`. Deliverables: `docs/parte-teorica.html`, PDF `docs/Arquitetura-Triagem-Chamados.pdf`, `docs/decisoes-stack.md`, schemas and prompts in `configs/`, `n8n/ticket-triage.json`, `n8n/error-handler.json`, `n8n/SETUP-WORKFLOW.md`, `docker-compose.yml` for n8n at `http://localhost:5678`, secrets only in `.env.example`.
- Public GitHub repository: https://github.com/joao-coimbra/triagem-chamados on branch `main`.
