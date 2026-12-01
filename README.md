<div align="center">

![Paseo Overcommitted — illustrated project cover](docs/media/hero.png)

# Paseo Overcommitted

![Paseo compatibility](https://img.shields.io/badge/Paseo-0.14%E2%80%930.16-22c55e?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Linux-64748b?style=flat-square)

[Features](#features) · [Getting started](#getting-started) · [Compatibility](#compatibility) · [Reference](docs/REFERENCE.md)

</div>

💾 Ever lost an afternoon of agent work because nobody committed it?

⏰ Overcommitted checks your Paseo projects and worktrees on a schedule, then commits and pushes anything left sitting there. 🛡️ It waits while an agent, script or terminal is busy. It can route protected branches like `main` to an interim branch instead. ⚠️ Current failures appear in the sidebar; each completed check replaces the warnings with its latest results.

## Features

| Feature | What you get |
| --- | --- |
| ⏰ Scheduled Git housekeeping | Checks every 60 minutes by default, from 1 minute to 7 days |
| 👀 Activity-aware | Busy agents, scripts, terminals and processes put a repo off until later |
| 🔀 Branch routing | Back up work on `main` to `overcommitted/main` without changing the agent’s branch, files or staging |
| 🗂️ Nested repos | Optionally sweeps Git repos inside project folders you name, by folder pattern |
| 🚫 Per-repository rules | Never check a repository, or only certain branches of it, and never push to chosen branches. One short rule syntax shared by three settings |
| 🔧 Automatic fixes | Merges a remote that moved ahead, clears crashed locks, finishes waiting pushes, saves detached work, and routes around remote branch protection. Only when nothing can be lost |
| 🤖 Optional agent help | Hands merge conflicts and failed commit checks to a Paseo agent, which never pushes or skips checks |
| ⚠️ Current warnings | Latest check's failures survive reloads and refresh on the next check |
| 🔍 Preview mode | See what would happen without staging, committing or pushing |
| ✍️ Local commit messages | Built from task titles, changed paths and diff stats. No model calls |

## How it fits

```mermaid
flowchart LR
    A[Registered projects and worktrees] --> B[Observe activity]
    B --> C{Eligible and idle?}
    C -->|Yes| D[Stage and commit]
    D --> E[Push the configured branch]
    C -->|Activity observed| F[Defer to a later check]
    E --> G[Persistent status and warnings]
```

## Getting started

Requires Linux, Paseo 0.14 through 0.16 (daemon and app; run on 0.14, typechecked against 0.16.0), Git, npm, and plugins enabled. Your daemon must have normal Git author information and remote authentication.

```bash
git clone https://github.com/papag00se/paseo-overcommitted.git
cd paseo-overcommitted
npm ci --ignore-scripts --fetch-retries=0
npm run typecheck
paseo plugin install "$PWD"
```

Open **Settings → Plugins → Overcommitted → Settings**. Start with **Preview**, inspect the eligible repositories, then use **Check now** when you are ready. Automatic commits and pushes start off. Turn them on only after reviewing Preview and listing the repositories to leave alone; the first scheduled check happens one interval after you enable them. Branch protection is opt-in. To exempt repositories, add rules under **Never check these repositories** (see [Rules](#rules)); nested repositories and symlinked aliases are covered too. In the interim prefix, `<current branch name>` is a placeholder for the protected branch's name: `overcommitted/<current branch name>` turns `main` into `overcommitted/main`. **Save settings** is at the top of the page. Leave settings with **← Back** or <kbd>Esc</kbd>.

Merging, stale-lock cleanup and finishing a waiting push each have a switch under **Automatic fixes**. Interim-branch routing for protected branches and detached HEADs is always on while interim branches are enabled. Agent help is off until you turn on **Use an agent to resolve conflicts or pre-checks** and pick a `provider/model`.

## Rules

**Never check these repositories**, **Protected branches** and **Check for child git repositories in these folders** all read the same one-rule-per-line syntax:

```text
<folder-pattern> [<branch-pattern> ...]
```

```text
# Skip a private repository entirely
~/Work/private-repo
# Skip app only while it is on main or a release branch; never push there either
~/Work/app main release/*
# Everything under lib except branches starting wip/
~/Work/lib !wip/*
# Quote folders containing spaces
"/home/me/My Projects/app" main
```

- **Folder patterns** match the repository's folder and its real path (so a symlink alias is covered). `*` stays inside one folder name, `**` crosses folders, `?` is one character, `~` is your home folder, and a path rule also covers everything below the folder. A lone `*` means every repository. Folders must be full paths (or start with `~`); anything else is rejected when you save.
- **Branch patterns** are git-style: `*`, `**`, `?`, `[abc]`, case-sensitive. A leading `!` excludes: `!main` means every branch except main; `release/* !release/old` means release branches except `release/old`. No branch patterns means every branch.
- **Order matters.** Per setting, the first line whose folder matches a repository decides for it; later lines are ignored for that repository. Put a specific repository above a `*` line to override it.
- Blank lines and lines starting with `#` are ignored.

| Setting | What the branch patterns mean |
| --- | --- |
| Never check these repositories | Skip the repository while its checked-out branch matches. Also refuses any push whose destination matches, including interim `overcommitted/...` branches. Reports show `skipped: excluded by rule <line>`. |
| Protected branches | The branches protected for matching repositories. Previews and reports show the rule that protected a branch. A plain list such as `main, master` still works and means `* main master`. |
| Child repository folders | Folder patterns only. A pattern selects among the folders Paseo already knows as a project or workspace; their repositories up to 4 levels down are checked. |

![Overcommitted settings in Paseo: automatic commits, check interval, protected branch names, interim branch prefix, child repository folders, automatic fixes and agent help](docs/media/settings.png)

## Compatibility

Designed for Linux and Paseo 0.14 through 0.16. `/proc` provides process observations. The plugin never force-pushes, resets, stashes, or rebases. If the remote branch has moved ahead, it merges those commits in only when Git proves the merge has no conflicts and replaces no ignored local files; otherwise it reports the problem and leaves everything as it was. Git ignore rules apply; review what your repositories track before enabling automatic staging.

Activity checks are observations, not an atomic idle lease. Unknown activity information produces a warning and does not prevent a commit or push. The [reference](docs/REFERENCE.md) explains the ownership, retry, branch, and race-window contracts in detail.

## Development

```bash
npm run typecheck
npm test
```

Tests use temporary repositories and local bare remotes rather than your real remotes. The SDK versions are pinned to 0.14.0. The plugin SDK is a development dependency; the client SDK is also needed at runtime by the timer's local connection and remains a production dependency.

After editing, run `paseo plugin reload overcommitted` and verify `paseo plugin ls overcommitted --json` reports `running` without an error. No daemon restart or reinstall is needed. Existing settings and saved warning dismissals are preserved. Warnings use the current screen and component-based sidebar APIs; the row count updates and the row disappears when all visible warnings are dismissed.

[Settings, activity checks, branch routing, retries, and failure visibility →](docs/REFERENCE.md)
