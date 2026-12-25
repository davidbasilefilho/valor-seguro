import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { Glob } from "bun";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const deps: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };
const has = (name: string) => name in deps;
const files = [...new Glob("src/**/*.{ts,tsx}").scanSync(".")];
const read = (f: string) => readFileSync(f, "utf8");
const filesWith = (re: RegExp) => files.filter((f) => re.test(read(f)));

test("Convex does not go through TanStack Query", () => {
  expect(has("@convex-dev/react-query")).toBe(false);
  expect(filesWith(/convexQuery|ConvexQueryClient|useConvexMutation|@convex-dev\/react-query/)).toEqual([]);
});

test("Convex projects use TanStack DB", () => {
  if (!has("convex")) return;
  expect(has("@tanstack/db")).toBe(true);
  expect(has("@tanstack/react-db")).toBe(true);
  // Sem `@tanstack/convex-db-collection`: ele baixa a consulta inteira a cada mudança e só persiste com um SQLite de
  // 1,1 MB. A sincronização por diferenças está em `src/data`; o motivo completo está no AGENTS.md.
  expect(has("@tanstack/convex-db-collection")).toBe(false);
  // Sem `@tanstack/offline-transactions`: só uma aba guardava escritas sem rede, e um erro que não fosse de recusa podia
  // descartar a mudança. A fila de `src/data/space.ts` grava de qualquer aba.
  expect(has("@tanstack/offline-transactions")).toBe(false);
});

test("shared client state uses TanStack Store, not repeated state", () => {
  // Heuristic: a store is present once any module-level shared state exists.
  const usesCreateStore = filesWith(/createStore\(/).length > 0;
  const usesContextState = filesWith(/createContext\([^)]*\)[\s\S]*useState\(/).length;
  if (usesContextState > 0) expect(usesCreateStore, "move shared state into @tanstack/react-store").toBe(true);
});

test("hand-rolled replacements of TanStack libraries are absent", () => {
  const banned: Record<string, string> = {
    "react-hook-form": "@tanstack/react-form",
    formik: "@tanstack/react-form",
    "react-markdown": "@tanstack/markdown",
    marked: "@tanstack/markdown",
    "markdown-it": "@tanstack/markdown",
    "highlight.js": "@tanstack/highlight",
    prismjs: "@tanstack/highlight",
    "react-window": "@tanstack/react-virtual",
    "react-virtualized": "@tanstack/react-virtual",
    "lodash.debounce": "@tanstack/react-pacer",
    "lodash.throttle": "@tanstack/react-pacer",
    "react-hotkeys-hook": "@tanstack/react-hotkeys",
    "react-router": "@tanstack/react-router",
    "react-router-dom": "@tanstack/react-router",
  };
  const found = Object.keys(banned).filter(has);
  expect(found.map((d) => `${d} -> ${banned[d]}`)).toEqual([]);
  expect(filesWith(/addEventListener\(\s*["']key(down|up)["']/)).toEqual([]); // use Hotkeys
});

test("at most one auth provider is installed", () => {
  const clerk = Object.keys(deps).filter((d) => d.startsWith("@clerk/"));
  const betterAuth = Object.keys(deps).filter(
    (d) => d === "better-auth" || d === "@convex-dev/better-auth" || d.startsWith("@better-auth/")
  );
  expect(
    clerk.length > 0 && betterAuth.length > 0,
    `choose Clerk or Better Auth: ${[...clerk, ...betterAuth].join(", ")}`
  ).toBe(false);
});

test("class merging uses the cn package", () => {
  expect(has("cn")).toBe(true);
  expect(has("tailwind-merge")).toBe(false);
  expect(filesWith(/from ["']tailwind-merge["']/)).toEqual([]);
});

test("Base UI package is the current one", () => {
  expect(has("@base-ui-components/react")).toBe(false);
});

test("Router view transitions use one mechanism per navigation", () => {
  const routerOption = filesWith(/defaultViewTransition|viewTransition\s*[:=]/).length > 0;
  const outletInVT = filesWith(/<ViewTransition[^>]*>\s*<Outlet\b/).length > 0;
  if (has("@tanstack/react-router") || has("@tanstack/react-start")) {
    expect(routerOption || outletInVT, "route changes need a view transition").toBe(true);
    expect(routerOption && outletInVT, "Router option and <ViewTransition> around Outlet both animate").toBe(false);
  }
});
