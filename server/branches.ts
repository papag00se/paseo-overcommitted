import { git } from "./command";
import type { Preferences } from "../shared/contracts";
import { Excluded, excludedChecker, protectedChecker } from "./rules";

export function interimName(template: string, branch: string): string {
  return template.includes("<current branch name>")
    ? template.replaceAll("<current branch name>", branch)
    : `${template.replace(/\/+$/, "")}/${branch}`;
}
export const occupiedBranches = async (root: string) => new Set((await git(root, ["worktree", "list", "--porcelain", "-z"])).split("\0").filter(s => s.startsWith("branch refs/heads/")).map(s => s.slice(18)));

// Plan only. Publishing the local ref later requires its observed old value.
export async function selectInterim(root: string, source: string, head: string, remote: string, settings: Preferences, preview: boolean, snapshot?: () => Promise<string>) {
  const base = interimName(settings.interimPrefix, source);
  await git(root, ["check-ref-format", "--branch", base]);
  const local = new Map<string, string>(), symbolic = new Set<string>();
  for (const row of (await git(root, ["for-each-ref", "--format=%(refname:lstrip=2) %(objectname) %(symref)", "refs/heads/"])).trim().split("\n").filter(Boolean)) {
    const [name, oid, symref] = row.split(" ");
    local.set(name, oid);
    if (symref) symbolic.add(name);
  }
  const remoteRefs = new Map((await git(root, ["ls-remote", "--heads", "--", remote])).trim().split("\n").filter(Boolean)
    .map(line => { const [oid, ref] = line.split("\t"); return [ref.replace(/^refs\/heads\//, ""), oid]; }));
  const occupied = await occupiedBranches(root);
  const protect = await protectedChecker(settings, root), exclude = await excludedChecker(settings, root);
  for (let ordinal = 1; ordinal <= 1000; ordinal++) {
    const name = ordinal === 1 ? base : `${base}-${ordinal}`;
    const refused = exclude.hits(name);
    if (refused) throw new Excluded(`skipped: interim branch ${name} excluded by rule ${refused.line}`);
    if (protect.hits(name) || occupied.has(name) || symbolic.has(name)) continue;
    if ([...local.keys(), ...remoteRefs.keys()].some(n => n !== name && (n.startsWith(`${name}/`) || name.startsWith(`${n}/`)))) continue;
    const old = local.get(name), remoteOid = remoteRefs.get(name);
    if (remoteOid && !preview) await git(root, ["fetch", "--no-tags", "--no-write-fetch-head", "--", remote, `refs/heads/${name}`]);
    let saved: string | undefined, compatible = true;
    for (const oid of new Set([old, remoteOid].filter((v): v is string => !!v))) {
      if (await git(root, ["merge-base", "--is-ancestor", oid, head]).then(() => true, () => false)) continue;
      // The source stays dirty after a backup. Reuse an exact snapshot of this
      // parent and tree instead of making the same commit on a new ordinal.
      const [parents, tree] = (await git(root, ["show", "-s", "--format=%P %T", oid]).catch(() => "")).trim().split(" ");
      if (!snapshot || parents !== head || (saved && saved !== oid) || tree !== await snapshot()) { compatible = false; break; }
      saved = oid;
    }
    if (compatible) return { name, old, saved, remoteOid };
  }
  throw new Error("Cannot find an available interim branch among the first 1000 ordinals");
}
