/** Confere os tipos com o tsrs: nativo onde há binário, WASM no resto. */
const NATIVE = new Set(["darwin-arm64", "linux-x64", "linux-arm64"]);
const native = NATIVE.has(`${process.platform}-${process.arch}`);
const run = (project: string) =>
  Bun.spawn(["bunx", ...(native ? ["tsrs", "--fast"] : ["@tsrs/wasm"]), "--noEmit", "-p", project], {
    stdio: ["inherit", "inherit", "inherit"],
  }).exited;
const codes = await Promise.all([run("."), run("convex")]);
process.exit(Math.max(...codes));

export {};
