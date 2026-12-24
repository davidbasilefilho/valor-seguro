import { expect, test } from "bun:test";

import { readManifests } from "./workspace-files";

const FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

test("the root package.json defines the version", async () => {
  const { rootPkg } = await readManifests();
  expect(rootPkg.json.version).toMatch(/^\d+\.\d+\.\d+(?:[-+].+)?$/);
});

test("every workspace version equals the root version", async () => {
  const { rootPkg, workspaces } = await readManifests();
  const bad = workspaces
    .filter(({ json }) => json.version !== rootPkg.json.version)
    .map(({ file, json }) => `${file}: ${json.version ?? "(missing)"} != ${rootPkg.json.version}`);
  expect(bad).toEqual([]);
});

test("sibling workspaces are referenced with workspace:, never a hard-coded version", async () => {
  const { rootPkg, workspaces } = await readManifests();
  const names = new Set(workspaces.map(({ json }) => json.name));
  const bad: string[] = [];
  for (const { file, json } of [rootPkg, ...workspaces]) {
    for (const field of FIELDS) {
      for (const [name, spec] of Object.entries<string>(json[field] ?? {})) {
        if (names.has(name) && !spec.startsWith("workspace:")) bad.push(`${file}#${field}: ${name}@${spec}`);
      }
    }
  }
  expect(bad).toEqual([]);
});
