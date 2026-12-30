---
title: "Same Job, N Repos, N Pipelines"
deck: "One Shared Home for Copy-Pasted CI"
description: "Moving copied pipelines into one shared repo is the easy half. The harder half is releasing that repo so that one change can't break every service at once."
date: 2026-09-30
updated: 2026-12-30
tags: ["GitHub Actions", "CI/CD", "DevOps", "Platform Engineering"]
shelf: delivery
symbol: copies
repo: "https://github.com/atkaridarshan04/shared-ci-actions"
files:
  - ".github/workflows/dev-pipeline.yml"
  - ".github/actions/build-candidate-image/action.yml"
  - "pipelines/repos.yaml"
  - "pipelines/templates/dev-pipeline.yml.tmpl"
  - "scripts/install-pipeline.sh"
  - "docs/maintaining/versioning.md"
---

Copying a working CI pipeline into a new repo feels fine. It stops feeling fine around the tenth repo.

I've looked after a set of repos like that. Every one had its own pipeline file, copied from whichever repo came before it and then left alone. They did roughly the same job, under a different filename in nearly every repo. Fixing something meant making the same edit in every repo by hand, which doesn't happen reliably. Some ended up current and some a few versions behind, and the only way to tell was to open each one.

![A copied pipeline in every repo drifts into different versions. One shared repo with releases lets every repo call the same pipeline by its version.](./same-job-n-repos-n-pipelines/shared-ci-one-pipeline-every-repo.png)

The fix was one shared repo. I later built a small [public version of the pattern](https://github.com/atkaridarshan04/shared-ci-actions), and the examples here come from that.

## First the steps, then the shape

GitHub has two ways to share pipeline code, and I ended up using both.

A **composite action** is a bundle of steps. It runs inside a job that the calling repo owns. That was the first layer: build an image, scan it, comment on the pull request, update the deployment config. Each repo kept its own jobs and permissions, and only the steps were shared.

That fixed the steps, but every repo still had its own list of jobs around them. When I compared them, they were all the same shape. So a second layer went on top.

A **reusable workflow** is a whole pipeline that another repo can call. It puts the composite actions into one fixed order. What's left in each repo is a trigger, its permissions and a few values:

```yaml title="pipelines/templates/dev-pipeline.yml.tmpl"
jobs:
  dev-pipeline:
    uses: atkaridarshan04/shared-ci-actions/.github/workflows/dev-pipeline.yml@{{ACTIONS_REF}}
    permissions:
      contents: read
      packages: write
      pull-requests: write
    with:
      service-name: {{SERVICE_NAME}}
      helm-key: {{HELM_KEY}}
```

I'd still go in this order. Starting with the full pipeline means guessing the shape. Starting with the steps means you can see it.

## The new problem: one change reaches everyone

Now one repo runs everybody's CI. If the others point at its main branch, every commit there reaches all of them on their next run. A change meant for one repo lands on all of them, and a bad merge stops every team.

So the shared repo needs real releases. The scheme is the one `actions/checkout` uses:

| Reference | Moves | Use it for |
|---|---|---|
| `@v1.2.0` | Never | Staying on one exact release |
| `@v1` | With every 1.x release | The normal choice: fixes, no breaking changes |
| `@main` | With every commit | Testing the shared repo itself |

A release creates a version tag that never changes, then moves `v1` to it. Repos on `v1` get fixes without doing anything. A breaking change becomes `v2`, and each repo moves when it's ready.

## What counts as breaking

Renaming an input is clearly breaking. Two others look safe and aren't:

- **Making a check stricter.** Nothing in the interface changed, but builds that passed yesterday fail today.
- **Changing the format of an image tag.** Anything that reads that tag stops working.

The rule that helped: judge by what the callers notice, not by what you edited.

> [!note] Moving tags are a trade
> A tag that moves is convenient and also a risk, because whoever controls the repo controls your build. For my own shared repo I accept that. For third-party actions I don't, so those are pinned to a full commit hash, and a script fails the build if one isn't.

## Rolling it out one repo at a time

There was no big switch. The new pipeline went into one repo, ran next to the old one until it was trusted, and then the old one came out. Then the next repo.

A script does the boring part. It takes one repo and one stage, fills in the template and opens a pull request:

```bash
./scripts/install-pipeline.sh test-api dev
```

Two choices in it are deliberate. It opens a pull request instead of pushing, so the owners of the repo see what's coming. And it refuses to run for a repo that isn't listed in the config, because a guessed setting would ship a broken pipeline into a real repo.

## What it costs

- **Someone has to own it.** A shared repo without an owner is worse than copies, because now everyone is stuck on it together.
- **Debugging has one more step.** The failing line is in another repo.
- **Not everything fits.** A repo that really is different should keep its own pipeline. Adding an option for every special case brings back the mess, with more indirection.

With two or three repos, copying is still fine. The moment more than a few are doing roughly the same thing, "copy it and adjust" stops being free. It's maintenance debt, and you just haven't been billed for it yet.

There's one more reason to do this: when a reusable workflow signs your images, the whole org has one signer. That's part of [Scanned Isn't Trusted, Signed Isn't Safe](/writing/scanned-isnt-trusted-signed-isnt-safe/).

## Takeaways

- Share the steps first. Share the whole shape once you can see that it's the same.
- A shared pipeline needs releases before it gets its second user.
- Judge a breaking change by what the callers notice.
- Roll out one repo at a time, next to the old pipeline.
