/** Sobe o Convex local e, na primeira vez, cria as variáveis que o login precisa. Aceita as opções de `convex dev`. */
const convex = (args: string[], stdout: "inherit" | "pipe" = "inherit") =>
  Bun.spawn(["bun", "scripts/convex-local.ts", ...args], { stdio: ["inherit", stdout, "inherit"] });

const read = async (name: string) =>
  (await new Response(convex(["env", "get", name], "pipe").stdout).text()).trim();

async function ensure(name: string, value: () => string) {
  if (!(await read(name))) await convex(["env", "set", name, value()]).exited;
}

await convex(["dev", "--once", "--skip-push"]).exited;
await ensure("BETTER_AUTH_SECRET", () => crypto.getRandomValues(new Uint8Array(32)).toBase64());
await ensure("SITE_URL", () => "http://localhost:3000");
process.exit(await convex(["dev", ...Bun.argv.slice(2)]).exited);

export {};
