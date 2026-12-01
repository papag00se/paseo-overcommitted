import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git } from "./command";

export type RunGit = (args: string[]) => Promise<string>;

// Only HEAD, index and worktree-specific config are private. Use the same files,
// Git objects, hooks and refs; don't create or switch a checkout. In particular,
// never run a command here that checks out a tree (including a merge).
export async function withSnapshot<T>(root: string, dir: string, common: string, head: string, signal: AbortSignal | undefined, fn: (run: RunGit) => Promise<T>) {
  const scratch = await mkdtemp(join(dir, "overcommitted-snapshot-"));
  try {
    await writeFile(join(scratch, "HEAD"), `${head}\n`);
    await mkdir(join(scratch, "info"));
    for (const file of ["index", "config.worktree", "info/sparse-checkout"]) {
      await copyFile(join(dir, file), join(scratch, file)).catch(error => { if (error.code !== "ENOENT") throw error; });
    }
    const env = { GIT_DIR: scratch, GIT_COMMON_DIR: common, GIT_WORK_TREE: root, GIT_INDEX_FILE: join(scratch, "index") };
    const run: RunGit = args => git(root, args, signal, env);
    // A conditional include can select hooks, signing, filters or identity by
    // branch or gitdir. Never silently checkpoint under a different policy.
    const config = ["config", "--includes", "--null", "--list"];
    if (await run(config) !== await git(root, config, signal)) throw new Error("Snapshot would change the repository's effective Git configuration; save manually");
    return await fn(run);
  } finally { await rm(scratch, { recursive: true, force: true }); }
}

export function commitMessage(names: string[], summary: string, titles: string[]): string {
  const clean = (s: string) => s.replace(/[\r\n\x00-\x1f]/g, " ").trim();
  const subject = titles.length ? clean(titles.join("; ")).slice(0, 90) : `save unattended changes in ${names.length} files`;
  return `chore(overcommitted): ${subject}\n\nAutomatic checkpoint after idle checks.\n\n${summary.trim()}\n\nChanged paths:\n${names.slice(0, 100).map(n => `- ${JSON.stringify(n)}`).join("\n")}${names.length > 100 ? `\n... and ${names.length - 100} more` : ""}\n`;
}

export async function commitStaged(run: RunGit, titles: string[], check: () => Promise<void>) {
  const names = (await run(["diff", "--cached", "--name-only", "-z"])).split("\0").filter(Boolean);
  if (!names.length) throw new Error("Changes cannot be staged (possibly a dirty submodule); leaving them untouched");
  const message = commitMessage(names, await run(["diff", "--cached", "--stat"]), titles);
  // A large diffstat can exceed Linux's per-argument limit (E2BIG).
  const messageDir = await mkdtemp(join(tmpdir(), "overcommitted-message-"));
  try {
    const path = join(messageDir, "message");
    await writeFile(path, message, { mode: 0o600 });
    await check();
    await run(["commit", "--file", path]);
  } finally { await rm(messageDir, { recursive: true, force: true }); }
}
