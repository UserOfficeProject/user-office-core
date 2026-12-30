# Contribution guide

## Developing UserOfficeProject/user-office-core

You consider contributing changes to UserOfficeProject/user-office-core – thank you!
Please consider these guidelines when filing a pull request:

- Commits follow the [Angular commit convention](https://github.com/angular/angular.js/blob/master/DEVELOPERS.md#-git-commit-guidelines)
- JavaScript is written using ES2015 features
- 2 spaces indentation
- Features and bug fixes should be covered by test cases
- If AI contributed meaningfully to the change, uncomment and fill in the "AI Usage" section of the PR template. Uncommenting the section adds the `ai:assisted` label automatically, or you can add it yourself. Dependabot PRs are labelled `ai:generated`
- It is the PR author's responsibility to make sure their PR is labelled correctly. The automation is only a helper, so check the label has been applied before requesting a review

## AI assisted contributions

AI coding assistants are welcome and the following rules apply.
- You are responsible for every line you submit and must be able to explain it.
- Disclose in the PR description that AI was used and add ai:assisted label.
- Never share secrets, personal data or production data with AI tools.
- Every PR needs approval from a human maintainer.
- Codex, Cursor, GitHub Copilot and most other agents read `AGENTS.md` natively. Claude Code loads it through `CLAUDE.md`. Copilot also uses `.github/copilot-instructions.md` and `.github/instructions/`. Make changes to project rules in `AGENTS.md` only, so that every tool stays in sync.

## Creating releases

To create a release, you must create a pull request from the develop branch into 'master' using the 'Create a merge commit' option. Once this has been approved it will automatically run the pipeline to generate a new release. [example](https://github.com/UserOfficeProject/user-office-core/pull/1621)

After this, create a new pull request merging 'master' into 'develop' using the 'Create a merge commit' option. There should be no files changed, but the commits listed. This is to ensure the branches remain in sync. [example](https://github.com/UserOfficeProject/user-office-core/pull/1623)

UserOfficeProject/user-office-core uses [semantic-release](https://github.com/semantic-release/semantic-release)
to release new versions automatically.

- Commits of type `fix` will trigger bugfix releases, think `0.0.1`
- Commits of type `feat` will trigger feature releases, think `0.1.0`
- Commits with `BREAKING CHANGE` in body or footer will trigger breaking releases, think `1.0.0`

All other commit types will trigger no new release.

> **_NOTE:_** When merging the pull requests with `Squash and merge` option on github, the title of the pull request should follow the commit guidelines mentioned above because all the commits are squashed into one commit with title od the PR as a message of the commit. Otherwise when using normal `Merge pull request` the title of the pull request doesn't need to follow the commit guidelines but only the commit messages.
