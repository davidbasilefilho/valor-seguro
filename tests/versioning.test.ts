import { test, expect } from "bun:test";

import { Glob } from "bun";

const ZERO_VER = /^0\.\d+\.\d+$/;

async function readVersion(path: string): Promise<string> {
  return (await Bun.file(path).json()).version;
}

function parse(v: string): [number, number, number] {
  const [a, b, c] = v.split(".").map(Number);
  return [a!, b!, c!];
}

// strict "greater than" for ZeroVer-style numeric versions
function isGreater(a: string, b: string): boolean {
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    if (x[i]! !== y[i]!) return x[i]! > y[i]!;
  }
  return false;
}

test("every package version is ZeroVer", async () => {
  for await (const p of new Glob("**/package.json").scan({})) {
    if (p.includes("node_modules")) continue;
    const j = await Bun.file(p).json();
    if (j.version !== undefined) expect(j.version, p).toMatch(ZERO_VER);
  }
});

// the sync-back merge of main into dev has origin/main as its second parent
async function isSyncBack(): Promise<boolean> {
  const res = await Bun.$`git rev-parse --verify --quiet HEAD^2^{commit}`.nothrow().quiet();
  if (res.exitCode !== 0) return false; // not a merge commit
  const main = await Bun.$`git rev-parse origin/main`.text();
  return res.text().trim() === main.trim();
}

test("version is strictly greater than main", async () => {
  if (process.env.GITHUB_REF_NAME === "main" && process.env.GITHUB_EVENT_NAME === "push") {
    return; // on main itself the versions are equal by definition
  }
  if (await isSyncBack()) {
    return; // dev now holds the released version, equal to main by definition
  }
  const cur = await readVersion("package.json");
  const main = JSON.parse(await Bun.$`git show origin/main:package.json`.text()).version;
  expect(isGreater(cur, main), `${cur} must be greater than main's ${main}`).toBe(true);
});
