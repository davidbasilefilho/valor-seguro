# Valor Seguro

Anote gastos e entradas numa frase: `mercado 84,90 ontem #casa`. O app abre na hora com o que está no aparelho, funciona sem internet e não pede conta. Com uma conta, os dados acompanham você em outros aparelhos.

## Rodar

Com o [mise](https://mise.jdx.dev) instalado:

```sh
mise install
mise run dev
```

O site abre em `http://localhost:3000`, com um Convex local que não precisa de conta.

| Comando           | O que faz                         |
| ----------------- | --------------------------------- |
| `bun run check`   | Lint, formatação, tipos e testes  |
| `bun run build`   | Build de produção                 |
| `bun run preview` | Serve o build em `localhost:3000` |

## Como funciona

- **Site:** TanStack Start no Cloudflare Workers. A capa e as telas de entrada são pré-renderizadas; as telas do app são uma casca estática.
- **Dados:** TanStack DB sobre o IndexedDB, com uma fila durável de escritas. O Convex guarda a cópia da conta e envia só o que mudou.
- **Conta:** Better Auth dentro do Convex, acessado pelo mesmo domínio do site.

## Publicar

As variáveis estão em `.env.example`. As do Convex são definidas com `bunx convex env set`. Publique primeiro o Convex, depois faça o build com os endereços dele e envie com `bunx cf deploy`.
