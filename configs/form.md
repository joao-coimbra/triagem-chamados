# Form Contract

- Path: `/form/chamado`
- Authentication: none
- Response mode: wait until the workflow finishes
- Title: `Abertura de chamado`
- Description: `Descreva o problema. A triagem classifica e encaminha sozinha.`
- Submit button: `Enviar chamado`

| Label | Field name | Tipo | Obrigatorio |
|---|---|---|---|
| Nome | `name` | text | sim |
| E-mail | `email` | email | sim |
| Assunto | `subject` | text | sim |
| Mensagem | `message` | textarea | sim |
