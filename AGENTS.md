# Valor Seguro

App de finanças pessoais em pt-BR: a pessoa escreve o gasto numa frase e o app abre na hora, com ou sem internet. Textos de tela, comentários e nomes de teste são em português; identificadores, em inglês.

## Comandos

- `bun run dev`: Convex local e site em `localhost:3000`. `bun run check`: lint, formatação, tipos e testes. `bun run build` e `bun run preview`: produção local.
- `node scripts/navegador/fluxo.cjs`: roteiro de ponta a ponta contra `localhost:3000`, com o build de produção servido e o Convex local no ar. Rode ao mexer em `src/data`, `convex` ou `public/sw.js`; os testes do Bun não cobrem o navegador.
- Convex só por `scripts/convex-local.ts`: ele ignora chaves do ambiente e recusa deployments que não sejam locais. Publicar site ou backend depende do ok do dono.
- O Vite e o `cf` rodam no Node porque o plugin da Cloudflare não aceita o Bun. A configuração do Worker é `cloudflare.config.ts`; a versão 2 do plugin não lê `wrangler.jsonc`.

## Onde fica cada coisa

- `src/domain`: regras puras (dinheiro em centavos, datas `AAAA-MM-DD`, leitura da frase). Sem React nem armazenamento.
- `src/data`: espaço da pessoa no aparelho, sincronização e sessão. `src/features`: telas. `src/ui`: peças do design. `src/components/ui`: shadcn sobre Base UI.
- `convex/sync.ts`: as duas únicas funções de dados, `changes` e `push`. Toda leitura e escrita parte da identidade da sessão, nunca de um id vindo do cliente.

## Dados

- A tela lê das coleções do TanStack DB, que nascem cheias do IndexedDB. Uma tela nova não espera a rede nem mostra carregamento para dados que já estão no aparelho.
- Cada escrita no servidor ganha uma revisão crescente por pessoa. O aparelho pede só o que veio depois do seu cursor; exclusões deixam uma marca, e a escrita otimista sai quando a revisão dela chega.
- `@tanstack/convex-db-collection` ficou de fora: baixa a consulta inteira a cada mudança e persiste com um SQLite de 1,1 MB. `tests/web-stack.test.ts` registra a escolha.
- `@tanstack/offline-transactions` também: só uma aba guardava escritas sem rede. A fila fica no IndexedDB da conta; qualquer aba grava nela, e envia a que tem a trava `fila:<conta>`. Só um `Rejected` tira um lote da fila sem ele subir.
- O token precisa ser da mesma conta do espaço aberto (`fetchToken`), e entrar em outra conta é recusado enquanto a anterior tiver mudanças por enviar. Dados de quem usava sem conta levam o id da conta de destino.
- O Google nunca se junta sozinho a uma conta com senha (`disableImplicitLinking`): o cadastro não confirma o e-mail, então quem usasse o de outra pessoa ganharia a conta dela. A volta do Google passa por `/entrando`, que confere a conta anterior antes de abrir a nova.
- Os limites dos campos estão em `src/domain/limits.ts`, e o Convex lê o mesmo arquivo.
- Escreva por `Space.mutate`, que passa pela fila durável. Uma mudança de formato em `src/domain/types.ts` pede três ajustes juntos: `convex/schema.ts`, `validate` em `convex/sync.ts` e a versão em `src/data/disk.ts`.
- Sair da conta apaga os bancos dela no aparelho. Uma conexão nova ao IndexedDB precisa fechar em `versionchange`, senão a exclusão fica presa.

## Interface

- O app é para pessoas organizando a própria vida financeira. Os textos falam do dinheiro delas, não da tecnologia.
- Cores: tinta petróleo sobre papel frio, com a faixa petróleo (`Band`, em `src/ui/section.tsx`) no alto de cada tela, de uma borda à outra da janela. O dourado (`--moeda`) fica na marca e no dia mais caro; o amarelo (`--realce`), em avisos. A textura é o V da marca repetido (`src/ui/texture.tsx`), na faixa e, bem mais fraca, no fundo de todas as páginas. As cores estão em `src/styles.css`; a ordem delas em `src/domain/colors.ts` foi validada para daltonismo, então o nome do rótulo acompanha sempre a cor.
- Cartão não é o jeito padrão de montar uma tela. O conteúdo começa direto na página, separado por espaço, alinhamento, tamanho de letra e linhas finas; coisas do mesmo tipo em sequência viram lista. Use um cartão quando a caixa diz algo: separa um objeto do resto, flutua por cima da página ou recebe texto.
- Uma tela vazia diz para que serve, oferece o primeiro passo e mostra um exemplo de como vai ficar (`EmptyState`, com os dados de `src/features/sample.tsx`).
- `/` abre sempre a página inicial, mesmo para quem já tem conta; a logo leva até ela, e o app instalado abre em `/painel`.
- Todo controle vem de `src/components/ui`, e os cantos são três: `rounded-sm` dentro de um controle, `rounded-md` nos controles, `rounded-lg` nas superfícies. `tests/react-prefs.test.ts` cobra os dois.
- Há três jeitos de lançar, e os três ficam à vista: a frase, o formulário (sempre com o nome "Novo lançamento", no alto da tela ou no "+" do celular) e repetir um lançamento de sempre.
- Ninguém começa com rótulos. Os comuns (`src/domain/common-tags.ts`) servem de exemplo e nascem quando um título pede ("uber" cria Transporte), menos se a pessoa apagou o rótulo ou deixou um lançamento parecido sem ele.
- `EntryField` é um `<textarea>` transparente sobre a mesma frase formatada (`Phrase`), com as mesmas medidas de letra. O destaque não pode mudar a largura do texto, senão o cursor sai do lugar. O valor vira `R$` por `execCommand("insertText")`, o único jeito de a troca entrar no desfazer do navegador.
- A barra da frase fica em Painel e Lançamentos.
- Datas aparecem por `formatDayNear` ou `formatDay`, e são digitadas em `DateField`: o campo nativo segue o idioma do navegador.
- Não dê a um componente o nome de um global (`Symbol`, por exemplo): o código do React Compiler usa o global e quebra só no build.
- Mostrar e esconder usa `<Activity>`. Troca de rota anima pelo `defaultViewTransition` do Router; `<ViewTransition>` fica de fora: o React desliga os eventos da página enquanto o prepara, e o que se digita nesse instante some. Item novo de lista entra com `starting:` no CSS. Atalhos usam o TanStack Hotkeys.
- Ação reversível acontece na hora e oferece desfazer; confirmação fica para o que não tem volta.
- Um script inline novo entra sozinho no CSP, porque `scripts/finish-build.ts` calcula os hashes. Um endereço externo novo precisa entrar na política desse arquivo.

## Versões

A versão é `0.Y.Z` e precisa ser maior que a da `main`. As faixas de dependência são carets zerados (`^2.0.0`, `^0.4.0`); depois de um `bun add`, reescreva a faixa. Os testes cobram os dois.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
