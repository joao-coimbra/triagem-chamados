# Configuração dos workflows

## 1. Iniciar o n8n

Na raiz do repositório, execute:

```powershell
copy .env.example .env
docker compose up -d
```

O `n8n` sobe como editor em `http://localhost:5678`, o `n8n-worker` processa a fila com `command: worker` em `http://localhost:5679`, o `redis` atende a fila em `6379` e o `postgres` guarda os dados internos do n8n em `5432`. Todos os serviços usam `restart: always`. O editor monta `./n8n-data:/home/node/.n8n`, o worker não monta esse diretório, e `OFFLOAD_MANUAL_EXECUTIONS_TO_WORKERS=true` fica nos dois serviços para que a execução manual aberta no editor seja despachada ao worker. A rede do compose se chama `unifecaf-ticket-triage` para identificar a pilha acadêmica da UniFECAF sem colidir com outros composes da UniFECAF. Os ports ficam sem aspas, no mesmo estilo do arquivo da aula. Os `POSTGRES_*` ficam só no `docker-compose.yml`, e as variáveis já definidas no compose não se repetem no `.env`. Os tickets ficam no schema `triage`, tabela `tickets`, no mesmo serviço Postgres usado pelo n8n.

`N8N_ENCRYPTION_KEY` precisa permanecer no `.env`, porque o editor e o worker compartilham o mesmo cofre de credenciais sem compartilhar a pasta local do n8n. As credenciais de owner não fazem parte desta entrega.

## 2. Criar a conta local

Abra `http://localhost:5678` e crie a conta owner local do n8n na primeira tela do editor.

## 3. Importar os workflows

Importe primeiro `n8n/error-handler.json` e depois `n8n/ticket-triage.json`.

## 4. Criar as credenciais

Na interface do n8n, crie:

- `Gemini account`
- `Postgres account`
- `Slack account`

Na credencial `Slack account`, guarde o bot token `xoxb-...` no cofre do n8n. O bot precisa do escopo `chat:write` e, se necessário para localizar o canal, `groups:read`. O nome do canal vem de `SLACK_CHANNEL`, e esse canal é privado (`triagem-chamados`). Em canal privado o bot só posta depois de ser convidado, então convide o bot deste projeto nele. Não use o bot de outro módulo.

O workflow importado já usa o Google Gemini Chat Model `gemini-2.5-flash` na faixa gratuita. O prompt, o parser e os outros nós não mudam.

### Como as credenciais entram em vigor

As credenciais são criadas no editor do n8n, e os segredos ficam só no banco interno do n8n, protegidos pela `N8N_ENCRYPTION_KEY`. O repositório versiona apenas o nome da credencial selecionada em cada nó, nunca o segredo.

Este workflow usa as credenciais `Gemini account`, `Slack account` e `Postgres account`. Quando você criar uma nova credencial no editor, nada muda na execução até o nó correspondente selecionar essa credencial. Em outras palavras: cadastrar a credencial por si só não altera o workflow já publicado.

A credencial `Redis account` pode ficar salva para um nó Redis futuro, mas ela não é usada neste projeto agora. O queue mode depende do Redis definido no `docker-compose.yml` com `QUEUE_BULL_REDIS_HOST=redis`, sem precisar de um nó Redis no workflow.

## 5. Preparar o Postgres dos tickets

O schema versionado está em `configs/postgres-schema.sql`. Aplique o arquivo no container Postgres já em execução para criar `triage.tickets` e as views auxiliares, porque scripts de inicialização não rodam de novo em um diretório de dados existente.

A credencial `Postgres account` usa o host `postgres`, porta `5432`, database `postgres`, user `postgres` e a senha do ambiente da aula já definida no compose. O JSON do workflow referencia só o nome da credencial; não versiona segredo.

## 6. Associar o workflow de erro

No workflow principal, abra **Settings** e escolha `error-handler` como error workflow.

## 7. Publicar e abrir o formulário

Publique o workflow principal e abra `http://localhost:5678/form/ticket`.

## 8. Preparar a gravação

Faça os testes com `gemini-2.5-flash`. Quando for gravar o vídeo, o autor poderá trocar apenas o modelo por uma opção paga do Gemini para reduzir o risco de HTTP 429. Mantenha o mesmo nó `Gemini Chat Model`, a credencial `Gemini account`, a cadeia, o prompt e o parser. Não faça essa troca durante a construção.
