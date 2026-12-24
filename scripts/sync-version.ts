// Usage: bun run version:sync [x.y.z]
// Optionally sets the root version, then copies it into every workspace package.json.
import { join } from "node:path";

import { readManifests, root } from "../tests/workspace-files";

const next = Bun.argv[2];
if (next && !/^\d+\.\d+\.\d+(?:[-+].+)?$/.test(next)) throw new Error(`Not a version: ${next}`);

const { rootPkg, workspaces } = await readManifests();
if (next) rootPkg.json.version = next;
if (typeof rootPkg.json.version !== "string") throw new Error("Set a version in the root package.json first.");

const write = (file: string, json: unknown) => Bun.write(join(root, file), `${JSON.stringify(json, null, 2)}\n`);
if (next) await write(rootPkg.file, rootPkg.json);
for (const { file, json } of workspaces) {
  if (json.version === rootPkg.json.version) continue;
  json.version = rootPkg.json.version;
  await write(file, json);
}
console.log(`Version ${rootPkg.json.version} synced to ${workspaces.length} workspaces.`);
