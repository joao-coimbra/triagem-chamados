# Configuração dos workflows

## 1. Iniciar o n8n

Na raiz do repositório, execute:

```powershell
copy .env.example .env
docker compose up -d
```

## 2. Criar a conta local

Abra `http://localhost:5678` e crie a conta local do n8n.

## 3. Importar os workflows

Importe primeiro `n8n/error-handler.json` e depois `n8n/ticket-triage.json`.

## 4. Criar as credenciais

Na interface do n8n, crie:

- `OpenAI account`
- `Airtable account`
- `Slack account`

Na credencial `Slack account`, guarde o bot token `xoxb-...` no cofre do n8n. O bot precisa do escopo `chat:write` e, se necessário para localizar o canal, `channels:read`. O nome do canal vem de `SLACK_CHANNEL`.

Para os testes de construção, crie também `Gemini account` e troque somente o sub-nó de chat. O prompt, o parser e os outros nós não mudam. Antes do export final, volte o sub-nó para o OpenAI Chat Model `gpt-5-mini`.

## 5. Preparar o Airtable

Crie a base e a tabela conforme `configs/airtable-schema.md`. Cole o base id e o table id na credencial ou nos campos do nó. Não versione esses ids se não quiser tornar pública a identificação da base.

Ids de base não são chaves, mas o token nunca entra no Git. O Personal Access Token deve ter acesso apenas a essa base e os escopos `data.records:read`, `data.records:write` e `schema.bases:read`.

## 6. Associar o workflow de erro

No workflow principal, abra **Settings** e escolha `error-handler` como error workflow.

## 7. Publicar e abrir o formulário

Publique o workflow principal e abra `http://localhost:5678/form/chamado`.

## 8. Limitar o gasto

No painel da OpenAI, defina o teto mensal de US$ 5.
