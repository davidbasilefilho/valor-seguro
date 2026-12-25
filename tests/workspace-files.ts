import { join } from "node:path";

import { Glob } from "bun";

/** Repository root, assuming this file lives in `<root>/tests/`. */
export const root = join(import.meta.dir, "..");

export interface Manifest {
  /** Path relative to the repository root. */
  file: string;
  json: Record<string, any>;
}

/** Reads the root manifest plus every workspace manifest the root `workspaces` globs match. */
export async function readManifests(): Promise<{ rootPkg: Manifest; workspaces: Manifest[] }> {
  const read = async (file: string): Promise<Manifest> => ({
    file,
    json: await Bun.file(join(root, file)).json(),
  });
  const rootPkg = await read("package.json");
  const ws = rootPkg.json.workspaces;
  const patterns: string[] = Array.isArray(ws) ? ws : (ws?.packages ?? []);
  const excluded = patterns.filter((p) => p.startsWith("!")).map((p) => new Glob(p.slice(1)));
  const files = new Set<string>();
  for (const pattern of patterns.filter((p) => !p.startsWith("!"))) {
    const glob = new Glob(`${pattern.replace(/\/$/, "")}/package.json`);
    for (const file of glob.scanSync({ cwd: root })) {
      if (file.includes("node_modules/")) continue;
      if (excluded.some((g) => g.match(file) || g.match(file.replace(/\/package\.json$/, "")))) continue;
      files.add(file);
    }
  }
  const workspaces = await Promise.all([...files].toSorted().map(read));
  return { rootPkg, workspaces };
}
