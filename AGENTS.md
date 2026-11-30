<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Graphify

Este repo está indexado no Graphify (`henrisantana07/ember-music`). Para perguntas sobre **estrutura do código, callers, dependências, impacto de mudança e testes vinculados**, consulte o grafo via MCP **antes** de grepar ou ler arquivos um a um.

- Comece com `list_repositories` e `graphify_help` (topic `tools`/`plan`) para saber o que esta conexão expõe; nunca invente `repository_id` — use o UUID ou `owner/name` retornado.
- Quando o arquivo ou símbolo já é conhecido, prefira `graphify_find` e `graphify_file_neighbors(symbols_only:true)` — são bem mais baratos que `query_graph`, que tende a ser difuso.
- Mapa rápido: `query_graph` (como funciona), `graphify_find`/`graphify_node` (onde está definido), `graphify_callers` (quem chama), `graphify_impact` (o que pode quebrar; `include_risk=true` ranqueia por testes vinculados), `graphify_trace` (como A chega a B), `graphify_tests_for` (testes ligados), `graphify_rank_files` (quais arquivos importam), `recall`/`remember` (memória do time — `remember` só com autorização).
- Use grep apenas para strings exatas: mensagens de erro, chaves de config, valores hardcoded.
- O grafo reflete o **branch padrão no último index**, não o working tree. Antes de editar, leia o arquivo local apontado pelo grafo; se o índice estiver desatualizado, avise. `graphify_tests_for` e `include_risk` leem o grafo — não executam testes.
- Se uma ferramenta do Graphify falhar ou o repo não estiver indexado, diga o erro explicitamente e caia para leitura de arquivos/grep, sem atribuir o resultado do fallback ao Graphify.
