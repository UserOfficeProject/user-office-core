# AGENTS.md

Instructions for AI coding agents working in this repository ([agents.md](https://agents.md) format). `CLAUDE.md` and `.github/copilot-instructions.md` only point here, so every tool reads the same rules.

## Project overview

- Project information is in the [README](README.md) and the [documentation](documentation/docs/) (published at <https://userofficeproject.github.io/user-office-core/develop/>)
- The README lists the repository layout and the main commands. Update it when either changes
- Before changing code, read the matching instruction file in [`.github/instructions/`](.github/instructions/) for the backend, frontend or e2e tests

## AI policy (non-negotiable)

These rules apply to every AI tool and override everything else in this file. Only a human maintainer can change them.

**How to work**
- Keep responses concise and objective. Lead with the answer or the action taken, and omit unnecessary preamble
- If the user is wrong, say so before doing the work
- Never make things up, such as file paths, commit hashes, APIs, config keys, GraphQL fields or test results. If you don't know, check the code or say so
- If a request can be read in more than one way, or facility-specific behaviour is unclear, ask before you start
- Only change what the task needs. No unrelated refactoring or reformatting

**Responsibility**
- The person who opens a PR is responsible for every line in it
- Every PR needs approval from at least one human maintainer. Agents must never approve or merge PRs, or dismiss reviews
- Say which AI tools you used in the PR description and add the `ai:assisted` label

**Data and licences**
- Never share personal data, passwords, tokens or `.env` contents
- Do not copy code from sources whose licence does not allow it in a BSD 3-Clause project

**Ask a human before you**
- push to `master` or `develop`, or open a PR into `master`
- force-push, rewrite shared history or delete branches
- skip git hooks, or turn off or weaken lint rules, type checks or tests
- add, remove or upgrade dependencies, or change Node versions or Docker base images
- change CI workflows, release settings, Dockerfiles, `CODEOWNERS` or repository secrets
- edit a database patch that is already merged
- run commands that delete database data or Docker volumes. The local test database reset used by e2e tests is the only exception

## Before writing code

**Goal: understand the problem and the codebase before producing a diff.**

- State your plan in one or two sentences before editing. For anything non-trivial, produce a numbered list of steps with a verification check for each
- Read the files you will touch, and the files that call them. Claude Code: use subagents for exploration so the main context stays clean
- Match existing patterns in the codebase, even if you would do it differently in a new project
- Say your assumptions out loud: "I'm assuming you want X, Y, Z. If that's wrong, say so." Do not bury assumptions inside the implementation
- If two approaches exist, present both with their tradeoffs. Do not pick one silently. Exception: trivial tasks (typo, rename, log line) where the change fits in one sentence

## Writing code

**Goal: the minimum code that solves the stated problem. Nothing speculative.**

- No features beyond what was asked
- No abstractions for single-use code, and no configurability, flexibility or hooks that were not requested
- No error handling for impossible scenarios. Handle the failures that can actually happen
- If the solution runs 200 lines and could be 50, rewrite it before showing it
- Do not add anything "for future extensibility". That is a future decision
- Prefer deleting code over adding code. Shipping less is almost always better
- Do not add comments unless absolutely necessary, the code should be self-explanatory

The test: would a senior engineer reading the diff call this overcomplicated? If yes, simplify.

## Pull requests

- Create your branch from `develop` and open the PR back into `develop`
- Write the PR title and commit messages in the format described in [CONTRIBUTING.md](CONTRIBUTING.md). The title matters most, because it becomes the commit message and decides the next release version
- Write the PR description using the template in [`pull-request.instructions.md`](.github/instructions/pull-request.instructions.md), including how to link the GitHub issue or Jira ticket

## Keeping these files up to date

Each rule lives in one file only: backend, frontend and e2e rules in `.github/instructions/`, background in `documentation/docs/`, everything else here. If an instruction no longer matches the code, tell the human and propose a fix as a diff. Do not silently follow or work around it.
