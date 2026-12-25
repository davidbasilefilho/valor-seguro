import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

import { Glob } from "bun";

const files = [...new Glob("src/**/*.{tsx,jsx}").scanSync(".")];
const read = (f: string) => readFileSync(f, "utf8");

function scan(patterns: RegExp[]): string[] {
  const hits: string[] = [];
  for (const f of files) {
    read(f)
      .split("\n")
      .forEach((line, i) => {
        if (patterns.some((p) => p.test(line))) hits.push(`${f}:${i + 1}: ${line.trim()}`);
      });
  }
  return hits;
}

test("visibility toggling uses Activity, not conditional rendering", () => {
  const hits = scan([
    /\{\s*!?[\w.?]+(\([^)]*\))?\s*&&\s*\(?\s*</, // {cond && <X />}
    /\?\s*\(?\s*<[^>]*>[^:]*:\s*null\s*\)?\s*\}/, // cond ? <X /> : null
    /\?\s*null\s*:\s*\(?\s*</, // cond ? null : <X />
    /style=\{\{[^}]*display:\s*(?:["']none["']|[^,}"']*\?)/, // inline display: none or conditional display
  ]);
  expect(hits).toEqual([]);
});

test("React never gets a manual startViewTransition call", () => {
  const hits = scan([/document\.startViewTransition\(/]);
  expect(hits).toEqual([]);
});

test("ViewTransition names are unique", () => {
  const names = new Map<string, string>();
  const dupes: string[] = [];
  for (const f of files) {
    for (const m of read(f).matchAll(/<ViewTransition[^>]*\sname="([^"]+)"/g)) {
      if (names.has(m[1]!)) dupes.push(`${m[1]} in ${names.get(m[1]!)} and ${f}`);
      names.set(m[1]!, f);
    }
  }
  expect(dupes).toEqual([]);
});

test("reduced motion is honored for view transitions", () => {
  const css = [...new Glob("src/**/*.css").scanSync(".")].map(read).join("\n");
  const usesVT = files.some((f) => read(f).includes("<ViewTransition"));
  if (usesVT) expect(css).toMatch(/prefers-reduced-motion/);
});

test("React Compiler is configured (or the project records a waiver)", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  if (pkg["x-react-compiler-waiver"]) return; // reason recorded, re-check on upgrades
  const configs = [...new Glob("{package.json,*.config.*,.babelrc*,app.json}").scanSync({ cwd: ".", dot: true })]
    .filter((f) => existsSync(f))
    .map(read)
    .join("\n");
  expect(configs).toMatch(/babel-plugin-react-compiler|reactCompiler|reactCompilerPreset|react-compiler/);
});

test("compiler lint rules are enabled", () => {
  const config = JSON.parse(readFileSync(".oxlintrc.json", "utf8"));
  // As regras do React Compiler fazem parte de `correctness` do plugin `react`.
  expect(config.plugins).toContain("react");
  expect(config.categories.correctness).toBe("error");
});

test("controle só nasce em src/components/ui, com os três cantos do tema", () => {
  const outside = scan([/<(button|select|input|textarea|details|table|label)\b/, /@base-ui/]);
  expect(outside.filter((hit) => !hit.startsWith("src/components/ui/"))).toEqual([]);
  expect(scan([/\brounded(-[a-z]{1,2})?-(xs|xl|\dxl|\[)/])).toEqual([]);
});

test("a lista não anima por <ViewTransition>, que faz perder o que se digita", () => {
  // O React desliga os eventos da página enquanto prepara a transição: um Enter dado nesse instante sumia.
  expect(scan([/<ViewTransition/])).toEqual([]);
});

test("a página não é feita de cartões", () => {
  // Fundo próprio e canto de superfície ficam no que flutua: diálogos, menus, campos e o painel da frase.
  const boxes = scan([
    /\brounded(-[trbl])?-lg\b/,
    /\bbg-card\b/,
    /(?=.*\brounded-md\b)(?=.*(?<![-\w])border(?![-\w]))/,
  ]);
  const floating = /^src\/(components\/ui\/|features\/(quick-entry-bar|app-layout)\.tsx)/;
  expect(boxes.filter((hit) => !floating.test(hit))).toEqual([]);
});
