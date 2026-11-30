# Decisões de stack

| Escolha | Motivo | Valor |
|---|---|---|
| Triagem de chamados | O enunciado descreve recebimento, classificação, encaminhamento e histórico | O caso cabe numa demonstração de até quatro minutos |
| Formulário nativo do n8n | Abre em localhost sem túnel. O Tally exige resposta rápida e pode causar duplicidade | A apresentação não depende de outro serviço |
| Airtable Free | Oferece 1.000 registros por base e 1.000 chamadas de API por mês. O fluxo faz uma escrita por execução | A base é visual e facilita demonstrar o histórico |
| Basic LLM Chain com Structured Output Parser | Cada chamado é independente e o modelo não precisa escolher ferramentas | Uma chamada produz JSON estável com baixo custo |
| Gemini em todo o projeto | O Google Gemini Chat Model `gemini-2.5-flash` atende à construção e ao JSON entregue. Para a gravação, o autor poderá selecionar um modelo pago do Gemini no mesmo nó e credencial para reduzir o risco de HTTP 429 | Evita reconfigurar a cadeia, o prompt e o parser |
| Campos e enums em inglês, textos livres em português | Mantém um contrato técnico estável e uma comunicação adequada ao solicitante | Facilita manutenção sem prejudicar a demonstração em português |
| Slack pelo nó nativo do n8n | É o alerta interno da equipe. A credencial `Slack account`, com o bot token somente no cofre do n8n, publica em um único canal privado definido por `SLACK_CHANNEL` | A mensagem nomeia a equipe responsável e o JSON exportado não expõe token |
| `draft_reply` somente no Airtable | O envio por Gmail no Docker adicionaria OAuth e outro ponto de falha | A resposta sugerida permanece visível sem fragilizar a apresentação |
| Error Trigger em workflow separado | Cobre falhas que impedem até o registro no Airtable | Erros de execução geram um alerta independente no Slack |
| Agradecimento puro vai para revisão manual | Sem pedido concreto, o modelo classifica `category` como `other` e a regra de revisão manual vale para toda categoria `other` | O contrato foi mantido. A fila `Queued` fica para sugestões de baixa prioridade que têm categoria |
