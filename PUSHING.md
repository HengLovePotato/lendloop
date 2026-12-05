# Publishing this repository to GitHub

This repo was created locally with a placeholder commit author
(`Your Name <you@example.com>`). Follow these steps once to make the history yours
and push it.

> **Why it matters:** GitHub only counts commits on your contribution graph when the
> commit email matches an email on your GitHub account (or your
> `ID+username@users.noreply.github.com` address — see
> GitHub → Settings → Emails).

## 1. Set your identity for this repo

```bash
cd lendloop
git config user.name  "Your Real Name"
git config user.email "you@your-github-email.com"
```

## 2. Rewrite the author on every commit

```bash
git rebase --root --exec "git commit --amend --reset-author --no-edit"
git tag -f v0.1.0          # move the release tag to the rewritten final commit
git log --format="%h %an <%ae> %s" | head   # check
```

> `--reset-author` keeps each commit's message and changes but sets you as author and
> sets the commit time to now. If you'd rather keep the original timestamps, use
> `git filter-repo --mailmap` instead (requires installing `git-filter-repo`).

## 3. Create the GitHub repository and push

Create an **empty** repository on GitHub named `lendloop` (no README, license or
.gitignore — this repo already has them). Then:

```bash
git remote add origin https://github.com/YOUR-USERNAME/lendloop.git
git push -u origin main
git push origin v0.1.0
```

Or, with the GitHub CLI:

```bash
gh repo create lendloop --public --source . --push
git push origin v0.1.0
```

## 4. Finishing touches

- Replace `YOUR-USERNAME` in `README.md` and `CHANGELOG.md` with your GitHub username
  (it's used in the CI badge and release links).
- On GitHub, add a description and topics (e.g. `fastapi`, `react`, `postgresql`,
  `typescript`, `sharing-economy`) and pin the repo to your profile.
- Create a release from the `v0.1.0` tag and paste the 0.1.0 section of `CHANGELOG.md`.
