## Learned User Preferences

- Build this module as a portfolio piece: keep tools free when they stay reliable, and use a paid LLM with a small spend cap for the graded demo. Free Gemini API quotas caused problems in the previous module; do not depend on a free LLM quota for the presentation. The Google AI Plus student plan covers the Gemini app, not Gemini API credits for n8n.
- During construction, test the model step on the free Gemini chat model. Use OpenAI `gpt-5-mini` for screenshots, the exported workflow, and the live presentation. Keep the chain, prompt, and parser fixed; only the chat-model sub-node and credential change.
- Keep code parameters, JSON keys, enums, and Airtable field names in English. Requester-facing prose (`summary`, `draft_reply`) and the project write-up stay in Portuguese.
- README is the how-to-run guide, modeled on `joao-coimbra/triagem-candidaturas-rh`. Academic narrative and the decision log (context, discarded alternative, and why) live under `docs/`, not in the README.
- Prefers Airtable on the free plan as the database. n8n orchestrates; Airtable automations and Airtable AI stay out.
- Lock the tool stack, nodes, and error paths with explicit options before implementation.
- Commit each completed progression on `main` of the public GitHub repository.

## Learned Workspace Facts

- This repo is the UniFECAF postgraduate module Automação de Processos e Workflows. Graded pieces: a theoretical document, an n8n workflow plus README, and a video of at most 4 minutes. The process is intelligent support-ticket triage.
- Approved AI step: one Basic LLM Chain with a Structured Output Parser, not the AI Agent node. The presentation model is the OpenAI Chat Model `gpt-5-mini`.
- Approved JSON contract: `category` (`access`, `billing`, `order`, `technical`, `other`), `priority` (`high`, `medium`, `low`), `sentiment` (`positive`, `neutral`, `negative`), `summary`, `responsible_team` (`access`, `billing`, `sales`, `support`), `draft_reply`, and `confidence` (0–1). Airtable uses the same names in Pascal_Snake.
- Routing: incomplete input stops before the model and records `Incomplete`. `confidence` below 0.6 or `category` `other` records `Manual_Review` and does not alert a team. `high` alerts the urgent channel and records `Urgent`. `medium` alerts `responsible_team` and records `Routed`. `low` only records `Queued`. Workflow `error-handler` alerts Slack when the execution fails.
- Intake is the n8n Form Trigger at `/form/chamado` with required fields `name`, `email`, `subject`, and `message`. The form waits until the run finishes. Team notification is the native n8n Slack node (`n8n-nodes-base.slack`), credential `Slack account` (bot token stored in the n8n credential vault), one channel read from `SLACK_CHANNEL`. The model receives `name`, `subject`, and `message`; requester email stays in Airtable. Discord and email already appeared in other modules, so this one uses Slack. Workflow files are in the repo (`n8n/ticket-triage.json`, `n8n/error-handler.json`).
- Approved design is `docs/superpowers/specs/2026-11-30-triagem-chamados-design.md` and the implementation plan is `docs/superpowers/plans/2026-11-30-triagem-chamados.md`. Deliverables: `docs/parte-teorica.html`, PDF `docs/Arquitetura-Triagem-Chamados.pdf`, `docs/decisoes-stack.md`, schemas and prompts in `configs/`, `n8n/ticket-triage.json`, `n8n/error-handler.json`, `n8n/SETUP-WORKFLOW.md`, `docker-compose.yml` for n8n at `http://localhost:5678`, secrets only in `.env.example`.
- Public GitHub repository: https://github.com/joao-coimbra/triagem-chamados on branch `main`.
