/**
 * Roda o Convex só na máquina, sem conta e sem rede. As credenciais do shell
 * saem do ambiente do processo: uma `CONVEX_DEPLOY_KEY` esquecida ali faria
 * `convex dev` publicar no deployment dela, mesmo com outro no `.env.local`.
 * Uso: bun scripts/convex-local.ts dev [--once]
 */
import { existsSync, readFileSync } from "node:fs";

const FORBIDDEN = ["CONVEX_DEPLOY_KEY", "CONVEX_DEPLOYMENT", "CONVEX_SELF_HOSTED_URL", "CONVEX_SELF_HOSTED_ADMIN_KEY"];
const env: Record<string, string | undefined> = { ...process.env, CONVEX_AGENT_MODE: "anonymous" };
for (const name of FORBIDDEN) delete env[name];

if (existsSync(".env.local")) {
  const deployment = /^CONVEX_DEPLOYMENT=(\S+)/m.exec(readFileSync(".env.local", "utf8"))?.[1];
  if (deployment && !/^(anonymous|local)[:-]/.test(deployment))
    throw new Error(`.env.local aponta para ${deployment}, que não é local. Nada foi executado.`);
}

const { exited } = Bun.spawn(["bunx", "convex", ...Bun.argv.slice(2)], {
  env,
  stdio: ["inherit", "inherit", "inherit"],
});
process.exit(await exited);
