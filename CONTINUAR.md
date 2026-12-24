# Para continuar a reescrita

Notas de passagem. Apague este arquivo quando o trabalho terminar.

## O pedido

Reescrita e redesign completos com mise, Bun 1.5, Convex, Workers, TanStack Start/Charts/DB, Motion, `cn`, Base UI, shadcn e Tabler. O essencial é ser local-first: abrir com o cache do aparelho, atualizar por diferenças e escrever de forma otimista. Design criativo, pouca fricção, desempenho e segurança. Dados antigos não importam. Dúvidas e decisões ficam para o final. **Merge na `main` e publicação esperam o ok do David.**

## O que está pronto

- Domínio, Convex, sincronização própria, telas, conta, uso sem conta, service worker, CSP e cabeçalhos (`scripts/finish-build.ts`).
- O roteiro de navegador (`scripts/navegador/fluxo.cjs`) passou inteiro no build de produção: visitante, criação de conta com migração dos dados, dois aparelhos, sem rede, sair, troca de conta, sessão vencida e exclusão. Depois disso só houve ajustes de lint, formatação e testes; rode de novo.
- `bun test` (66) e tipos passaram antes dos últimos ajustes pequenos em `cloud.ts`, `nova-senha.tsx`, `rosette.tsx` e `sw.js`.

## O que falta

1. Rodar `bun run check`, `bun run build` e o roteiro de navegador.
2. Testes para `sealOf`, `filterTransactions`, `ledgerRows`, `frequentEntries`, `tagCompletions`, `changesToAdopt` e o bloqueio por `PROXY_SECRET` em `convex/http.ts`.
3. Refazer o `AGENTS.md` (pedido do David: o atual é de outra época de agentes), mantendo o bloco do Convex, e escrever o README.
4. Visual: ao completar `#sa`, a prévia anuncia "sa (rótulo novo)"; não deveria enquanto houver sugestões. Rever telas em claro/escuro e celular, acessibilidade e tamanho do pacote (`index` com cerca de 424 kB antes do gzip).
5. Abrir o PR para a `main`. Ele ainda não foi aberto.

## Como rodar

- `bun run dev` sobe o Convex local e o site em `localhost:3000`. `bun run preview` serve o build.
- Os roteiros de `scripts/navegador` usam Playwright com o site na porta 3000. Os de telas são de rascunho.
- O `CONVEX_DEPLOY_KEY` do ambiente de nuvem usado aqui aponta para o desenvolvimento do **eureka**. Use o Convex só por `scripts/convex-local.ts`, que ignora essa chave.

## Decisões para contar ao David

- Convex em vez de Elysia: tempo real e transações com menos código.
- Sincronização própria em vez de `@tanstack/convex-db-collection`, que baixa a consulta inteira a cada mudança e persiste com um SQLite de 1,1 MB.
- Better Auth em vez de Clerk. "Esqueci a senha" só liga com `RESEND_API_KEY` e `EMAIL_FROM`. Sem login do Google nem confirmação de e-mail.
- Dá para usar sem conta; ao entrar, os dados vão junto.
- O plugin da Cloudflare v2 usa `cloudflare.config.ts` e o `cf`, que ainda precisam do Node.
- Em aberto: projeto do Convex em produção, nome e domínio do Worker, `PROXY_SECRET` em produção, e um PR único em vez de `dev` com pilha de releases.
