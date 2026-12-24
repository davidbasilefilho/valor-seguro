import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { readManifests, root } from "./workspace-files";

// ^M.0.0 (M >= 1), ^0.m.0 (m >= 1) or ^0.0.p, each with an optional prerelease suffix such as
// -beta.1, for packages that only publish prereleases. ^0.0.0 is accepted as a degenerate ^0.0.p.
const RANGE = /^\^(?:[1-9]\d*\.0\.0|0\.[1-9]\d*\.0|0\.0\.\d+)(?:-[0-9A-Za-z.-]+)?$/;
const FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];
// Not semver ranges, so not checked: workspace:, file:, link:, git and github: URLs, tarball URLs.
// catalog: references are not checked either; the catalog entries they point to are.
// $name override references point at a direct dependency, whose own range is checked.
const SKIP = /^(workspace:|file:|link:|git\+|git:|github:|https?:|catalog:|\$)/;
const TILDE = /^~(\d+)\.(\d+)\.(\d+)$/;

// Peer-range exception: ~X.Y.Z passes for a package when another declared and installed package
// lists it in peerDependencies with a range whose lower bound is exactly X.Y.Z, that admits all of
// X.Y.x, rejects X.(Y+1).0, and is narrower than the zeroed caret (for 0.x that means it also
// rejects the caret's floor). `declared` maps each declared name to the directories of the
// manifests that declare it. Bun's isolated installs link a package only into the declaring
// workspace's node_modules, so look there first, then in the root.
// Reads node_modules, so run `bun install` before `bun test`.
function peerNarrows(name: string, spec: string, declared: Map<string, string[]>): boolean {
  const m = TILDE.exec(spec);
  if (!m) return false;
  const [x, y, z] = m.slice(1).map(Number) as [number, number, number];
  const floor = x > 0 ? `${x}.0.0` : y > 0 ? `0.${y}.0` : `0.0.${z}`;
  // The version just below X.Y.Z, which the peer range must reject so that X.Y.Z is its lower bound.
  const below = z > 0 ? `${x}.${y}.${z - 1}` : y > 0 ? `${x}.${y - 1}.999999` : x > 0 ? `${x - 1}.999999.999999` : null;
  for (const [other, dirs] of declared) {
    if (other === name) continue;
    const file = [...dirs, "."]
      .map((dir) => join(root, dir, "node_modules", other, "package.json"))
      .find((f) => existsSync(f));
    if (!file) continue;
    const peer = JSON.parse(readFileSync(file, "utf8")).peerDependencies?.[name];
    if (typeof peer !== "string") continue;
    const ok = (v: string) => Bun.semver.satisfies(v, peer);
    if (!ok(`${x}.${y}.${z}`) || !ok(`${x}.${y}.999999`) || ok(`${x}.${y + 1}.0`)) continue;
    if ((below !== null && ok(below)) || (x === 0 && ok(floor))) continue;
    return true;
  }
  return false;
}

function check(where: string, name: string, spec: unknown, bad: string[], declared: Map<string, string[]>) {
  if (typeof spec !== "string") return;
  if (SKIP.test(spec)) return;
  if (peerNarrows(name, spec, declared)) return;
  let range = spec;
  if (spec.startsWith("npm:")) {
    // npm:pkg@^1.0.0 or npm:@scope/pkg@^1.0.0 is checked on the range after the last "@".
    const rest = spec.slice(4);
    const at = rest.lastIndexOf("@");
    range = at > 0 ? rest.slice(at + 1) : "";
  }
  // A union such as ^18.0.0 || ^19.0.0 passes when every side matches.
  if (!range.split("||").every((side) => RANGE.test(side.trim()))) bad.push(`${where}: ${name}@${spec}`);
}

function checkMap(where: string, map: unknown, bad: string[], declared: Map<string, string[]>) {
  if (!map || typeof map !== "object") return;
  for (const [name, spec] of Object.entries(map)) {
    if (spec && typeof spec === "object") checkMap(where, spec, bad, declared); // nested overrides
    else check(where, name, spec, bad, declared);
  }
}

test("every declared dependency range is a zeroed caret", async () => {
  const { rootPkg, workspaces } = await readManifests();
  const declared = new Map<string, string[]>();
  for (const { file, json } of [rootPkg, ...workspaces]) {
    for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const name of Object.keys(json[field] ?? {}))
        declared.set(name, [...(declared.get(name) ?? []), dirname(file)]);
    }
  }
  const bad: string[] = [];
  for (const { file, json } of [rootPkg, ...workspaces]) {
    for (const field of FIELDS) checkMap(`${file}#${field}`, json[field], bad, declared);
    checkMap(`${file}#overrides`, json.overrides, bad, declared);
    checkMap(`${file}#resolutions`, json.resolutions, bad, declared);
    const ws = json.workspaces && !Array.isArray(json.workspaces) ? json.workspaces : {};
    checkMap(`${file}#catalog`, json.catalog ?? ws.catalog, bad, declared);
    for (const [name, catalog] of Object.entries<any>(json.catalogs ?? ws.catalogs ?? {})) {
      checkMap(`${file}#catalogs.${name}`, catalog, bad, declared);
    }
  }
  expect(bad).toEqual([]);
});
